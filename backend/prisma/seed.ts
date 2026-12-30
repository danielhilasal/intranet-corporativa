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
  PermissionLevel,
  PrismaClient,
  RoleName,
  SubmissionStatus,
  NotificationType,
} from '@prisma/client';
import bcrypt from 'bcryptjs';
import { EMPRESAS, MODULOS, sembrarCatalogo } from './catalogo';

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

  // 1. Catálogo base: departamentos, empresas y módulos del portal (prisma/catalogo.ts)
  const ids = await sembrarCatalogo(prisma);
  const deptId = ids.departamento;

  // 2. Usuarios con jerarquía (clave natural: email)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@empresa.local' },
    update: { username: 'admin', employeeCode: 'EMP-0001' },
    create: {
      username: 'admin',
      employeeCode: 'EMP-0001',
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
    update: { username: 'gerente.rrhh', employeeCode: 'EMP-0003' },
    create: {
      username: 'gerente.rrhh',
      employeeCode: 'EMP-0003',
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
    update: { username: 'jefe.ti', employeeCode: 'EMP-0002' },
    create: {
      username: 'jefe.ti',
      employeeCode: 'EMP-0002',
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
    update: { username: 'juan.perez', employeeCode: 'EMP-0004' },
    create: {
      username: 'juan.perez',
      employeeCode: 'EMP-0004',
      email: 'juan.perez@empresa.local',
      fullName: 'Juan Pérez',
      jobTitle: 'Analista de soporte',
      passwordHash,
      role: RoleName.EMPLOYEE,
      departmentId: deptId('TI'),
      managerId: itManager.id, // Jefe directo: Roberto Castro
    },
  });

  // 2b. Accesos y permisos de prueba
  // Empresas autorizadas por usuario
  const accesoEmpresas: [string, string[]][] = [
    [admin.id, ['TSA', 'EXP']],
    [itManager.id, ['TSA', 'EXP']],
    [hrManager.id, ['TSA']],
    [employee.id, ['TSA']],
  ];
  await prisma.userCompany.createMany({
    data: accesoEmpresas.flatMap(([userId, codigos]) => codigos.map((c) => ({ userId, companyId: ids.empresa(c) }))),
    skipDuplicates: true,
  });

  // Permisos de prueba. El admin NO tiene módulos: solo entra al Administrador de Permisos.
  // skipDuplicates: no pisa cambios hechos después desde el Administrador de Permisos.
  const { FULL, READ } = PermissionLevel;
  const permisos: [string, string, string, PermissionLevel][] = [
    [itManager.id, 'TSA', 'calidad', FULL],
    [itManager.id, 'TSA', 'tintoreria', FULL],
    [itManager.id, 'TSA', 'mantenimiento', READ],
    [itManager.id, 'EXP', 'embarques', READ],
    [hrManager.id, 'TSA', 'rrhh', FULL],
    [hrManager.id, 'TSA', 'seguridad', READ],
    [employee.id, 'TSA', 'tintoreria', READ],
    [employee.id, 'TSA', 'calidad', READ],
  ];
  await prisma.modulePermission.createMany({
    data: permisos.map(([userId, emp, modulo, level]) => ({
      userId,
      companyId: ids.empresa(emp),
      moduleId: ids.modulo(modulo),
      level,
      grantedById: admin.id,
    })),
    skipDuplicates: true,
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
  console.log(`- Empresas: ${EMPRESAS.map((e) => e.code).join(', ')} · Módulos del portal: ${MODULOS.length}`);
  console.log('- Usuarios de prueba (login: usuario o código + empresa; clave: SEED_PASSWORD o la de desarrollo):');
  console.log('  * admin        / EMP-0001  TSA, EXP  sin módulos (solo Administrador de Permisos)');
  console.log('  * jefe.ti      / EMP-0002  TSA: Calidad, Tintorería, Mantenimiento · EXP: Embarques');
  console.log('  * gerente.rrhh / EMP-0003  TSA: RRHH, Seguridad Industrial');
  console.log('  * juan.perez   / EMP-0004  TSA: Tintorería y Calidad (lectura)');
}

main()
  .catch((e: unknown) => {
    console.error('Error ejecutando seed:', e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
