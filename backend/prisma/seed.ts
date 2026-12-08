// prisma/seed.ts — Datos iniciales de DESARROLLO para la intranet
// Alineado con schema.prisma (FormSubmission, ApprovalStep, RoleName, SubmissionStatus...).
// Idempotente: usa upsert y no borra tablas. Se puede ejecutar varias veces.
//
// Uso:   npx prisma db seed        (requiere "prisma.seed" en package.json)
//        npm run prisma:seed
//
// Seguridad:
//  - Se niega a correr si NODE_ENV=production (salvo ALLOW_SEED_IN_PRODUCTION=true).
//  - La contraseña de prueba se toma de SEED_PASSWORD; si no existe, usa una clave
//    de desarrollo. Nunca usar estos usuarios en producción.

import {
  PrismaClient,
  RoleName,
  SubmissionStatus,
  NotificationType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEV_DEFAULT_PASSWORD = 'Intranet2026!';

function assertSafeEnvironment(): void {
  const isProduction = process.env.NODE_ENV === 'production';
  const forced = process.env.ALLOW_SEED_IN_PRODUCTION === 'true';
  if (isProduction && !forced) {
    throw new Error(
      'Seed bloqueado: NODE_ENV=production. Este script solo crea datos de prueba.',
    );
  }
}

async function main(): Promise<void> {
  assertSafeEnvironment();
  console.log('Iniciando seed de desarrollo de la intranet...');

  const password = process.env.SEED_PASSWORD ?? DEV_DEFAULT_PASSWORD;
  const passwordHash = await bcrypt.hash(password, 10);

  // 1. Departamentos (clave natural: code)
  const departments = [
    { code: 'TI', name: 'Tecnología de la Información' },
    { code: 'RRHH', name: 'Recursos Humanos' },
    { code: 'FIN', name: 'Finanzas y Contabilidad' },
  ] as const;

  const dept: Record<string, string> = {};
  for (const d of departments) {
    const row = await prisma.department.upsert({
      where: { code: d.code },
      update: { name: d.name, isActive: true },
      create: { code: d.code, name: d.name },
    });
    dept[d.code] = row.id;
  }

  const deptId = (code: string): string => {
    const id = dept[code];
    if (!id) throw new Error(`Departamento no encontrado: ${code}`);
    return id;
  };

  // 2. Usuarios con jerarquía (clave natural: email)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@empresa.local' },
    update: {},
    create: {
      email: 'admin@empresa.local',
      fullName: 'Carlos Mendoza (Admin)',
      jobTitle: 'Administrador del sistema',
      passwordHash,
      role: RoleName.ADMIN,
      departmentId: deptId('TI'),
    },
  });

  const hrManager = await prisma.user.upsert({
    where: { email: 'gerente.rrhh@empresa.local' },
    update: {},
    create: {
      email: 'gerente.rrhh@empresa.local',
      fullName: 'Ana María Morales',
      jobTitle: 'Gerente de Recursos Humanos',
      passwordHash,
      role: RoleName.APPROVER,
      departmentId: deptId('RRHH'),
      managerId: admin.id,
    },
  });

  const itManager = await prisma.user.upsert({
    where: { email: 'jefe.ti@empresa.local' },
    update: {},
    create: {
      email: 'jefe.ti@empresa.local',
      fullName: 'Roberto Castro',
      jobTitle: 'Jefe de TI',
      passwordHash,
      role: RoleName.APPROVER,
      departmentId: deptId('TI'),
      managerId: admin.id,
    },
  });

  const employee = await prisma.user.upsert({
    where: { email: 'juan.perez@empresa.local' },
    update: {},
    create: {
      email: 'juan.perez@empresa.local',
      fullName: 'Juan Pérez',
      jobTitle: 'Analista de soporte',
      passwordHash,
      role: RoleName.EMPLOYEE,
      departmentId: deptId('TI'),
      managerId: itManager.id, // Jefe directo: Roberto Castro
    },
  });

  // 3. Plantilla de formulario (clave natural: slug)
  const template = await prisma.formTemplate.upsert({
    where: { slug: 'vacaciones-permiso' },
    update: {},
    create: {
      slug: 'vacaciones-permiso',
      name: 'Solicitud de Vacaciones o Permiso Personal',
      description:
        'Formulario oficial para solicitar días de descanso o permisos administrativos.',
      departmentId: deptId('RRHH'),
      schemaJson: {
        version: 1,
        fields: [
          {
            name: 'leaveType',
            label: 'Tipo de Solicitud',
            type: 'select',
            required: true,
            options: ['Vacaciones Anuales', 'Permiso Personal', 'Cita Médica'],
          },
          { name: 'startDate', label: 'Fecha de Inicio', type: 'date', required: true },
          { name: 'endDate', label: 'Fecha de Finalización', type: 'date', required: true },
          {
            name: 'totalDays',
            label: 'Total de Días Hábiles',
            type: 'number',
            required: true,
            min: 0.5,
          },
          {
            name: 'comments',
            label: 'Observaciones o Cobertura de Puesto',
            type: 'textarea',
            required: false,
          },
        ],
      },
    },
  });

  // 4. Flujo de 2 pasos: 1) Jefe directo, 2) Aprobador (RRHH)
  const steps = [
    { stepOrder: 1, name: 'Aprobación Jefe Inmediato', requiresManager: true, requiredRole: null },
    {
      stepOrder: 2,
      name: 'Validación Recursos Humanos',
      requiresManager: false,
      requiredRole: RoleName.APPROVER,
    },
  ] as const;

  for (const s of steps) {
    await prisma.workflowStepTemplate.upsert({
      where: { templateId_stepOrder: { templateId: template.id, stepOrder: s.stepOrder } },
      update: { name: s.name, requiresManager: s.requiresManager, requiredRole: s.requiredRole },
      create: {
        templateId: template.id,
        stepOrder: s.stepOrder,
        name: s.name,
        requiresManager: s.requiresManager,
        requiredRole: s.requiredRole,
      },
    });
  }

  // 5. Solicitud de ejemplo (solo si el empleado aún no tiene una de esta plantilla)
  const existing = await prisma.formSubmission.findFirst({
    where: { applicantId: employee.id, templateId: template.id },
  });

  if (!existing) {
    // Atómico: solicitud + pasos de aprobación + notificación al primer aprobador
    const submission = await prisma.$transaction(async (tx) => {
      const created = await tx.formSubmission.create({
        data: {
          templateId: template.id,
          applicantId: employee.id,
          status: SubmissionStatus.PENDING,
          currentStep: 1,
          formData: {
            leaveType: 'Vacaciones Anuales',
            startDate: '2026-12-15',
            endDate: '2026-12-19',
            totalDays: 5,
            comments: 'Dejo tareas documentadas y asignadas al equipo de soporte.',
          },
          steps: {
            create: [
              { stepOrder: 1, status: SubmissionStatus.PENDING, approverId: itManager.id },
              { stepOrder: 2, status: SubmissionStatus.PENDING, approverId: hrManager.id },
            ],
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: itManager.id,
          type: NotificationType.APPROVAL_REQUIRED,
          title: 'Nueva solicitud pendiente',
          message: `${employee.fullName} envió "${template.name}" (folio #${created.folio}).`,
          referenceId: created.id,
        },
      });

      return created;
    });

    console.log(`- Solicitud de ejemplo creada: folio #${submission.folio}`);
  } else {
    console.log(`- Solicitud de ejemplo ya existía: folio #${existing.folio}`);
  }

  console.log('Seed completado:');
  console.log('- Departamentos: TI, RRHH, FIN');
  console.log('- Usuarios de prueba (clave: SEED_PASSWORD o la clave de desarrollo):');
  console.log('  * Admin:          admin@empresa.local');
  console.log('  * Aprobador TI:   jefe.ti@empresa.local');
  console.log('  * Aprobador RRHH: gerente.rrhh@empresa.local');
  console.log('  * Empleado:       juan.perez@empresa.local');
}

main()
  .catch((e: unknown) => {
    console.error('Error ejecutando seed:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
