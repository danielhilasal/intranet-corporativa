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
  ModuleArea,
  PermissionLevel,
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

  // 2b. Empresas, catálogo de módulos del portal y permisos de prueba
  const empresas = [
    { code: 'TSA', name: 'Textiles San Andrés, S.A. de C.V.', shortName: 'Textiles San Andrés', description: 'Planta textil' },
    { code: 'EXP', name: 'Exportadora TSA, S.A. de C.V.', shortName: 'Exportadora TSA', description: 'Comercio exterior y embarques' },
  ] as const;
  const empresaId: Record<string, string> = {};
  for (const e of empresas) {
    const row = await prisma.company.upsert({
      where: { code: e.code },
      update: { name: e.name, shortName: e.shortName, description: e.description },
      create: e,
    });
    empresaId[e.code] = row.id;
  }

  // Mismo catálogo que muestra el diseño de Stitch (Portal de Departamentos).
  const { PRODUCCION, COMERCIAL, ADMINISTRACION } = ModuleArea;
  const modulos = [
    { code: 'hilados', name: 'Hilados', description: 'Control de husos, títulos y lotes de algodón.', icon: 'spool', area: PRODUCCION },
    { code: 'tejidos', name: 'Tejidos', description: 'Órdenes de telar y eficiencia de tejido.', icon: 'texture', area: PRODUCCION },
    { code: 'tintoreria', name: 'Tintorería', description: 'Recetas de teñido, colorimetría y tinas.', icon: 'palette', area: PRODUCCION, route: '/modulos/tintoreria' },
    { code: 'estampado', name: 'Estampado', description: 'Diseños de colección, pantallas y turnos.', icon: 'layers', area: PRODUCCION },
    { code: 'costureria', name: 'Costurería', description: 'Líneas de costura, ruedos y productividad.', icon: 'content_cut', area: PRODUCCION },
    { code: 'calidad', name: 'Control de Calidad', description: 'Inspección de lote, OEKO-TEX y defectos.', icon: 'verified', area: PRODUCCION, route: '/modulos/control-calidad' },
    { code: 'confecciones', name: 'Módulo y Confecciones', description: 'Ensamble de batas, sets y confección especial.', icon: 'checkroom', area: PRODUCCION },
    { code: 'empaque', name: 'Empaque Especial', description: 'Etiquetado retail, kits y empaque export.', icon: 'inventory_2', area: PRODUCCION },
    { code: 'bodega', name: 'Bodega', description: 'Inventarios de materia prima y producto terminado.', icon: 'warehouse', area: COMERCIAL },
    { code: 'ventas', name: 'Ventas', description: 'Pedidos locales, salas de venta y clientes.', icon: 'storefront', area: COMERCIAL },
    { code: 'embarques', name: 'Embarques', description: 'Despachos, contenedores y aduanas TSA.', icon: 'local_shipping', area: COMERCIAL },
    { code: 'compras', name: 'Compras', description: 'Requisiciones, proveedores e insumos.', icon: 'shopping_cart', area: ADMINISTRACION },
    { code: 'rrhh', name: 'RRHH', description: 'Boletas, permisos, turnos y comunicados.', icon: 'groups', area: ADMINISTRACION },
    { code: 'ecologia', name: 'Ecología', description: 'Tratamiento de agua y metas sostenibles.', icon: 'eco', area: ADMINISTRACION },
    { code: 'seguridad', name: 'Seguridad Industrial', description: 'Protocolos de planta, EPP e incidentes.', icon: 'health_and_safety', area: ADMINISTRACION },
    { code: 'mantenimiento', name: 'Mantenimiento', description: 'Órdenes preventivas y maquinaria textil.', icon: 'build', area: ADMINISTRACION },
  ];
  const moduloId: Record<string, string> = {};
  for (const [orden, m] of modulos.entries()) {
    const datos = { ...m, route: m.route ?? null, sortOrder: (orden + 1) * 10 };
    const row = await prisma.portalModule.upsert({ where: { code: m.code }, update: datos, create: datos });
    moduloId[m.code] = row.id;
  }

  // Empresas autorizadas por usuario
  const accesoEmpresas: [string, string[]][] = [
    [admin.id, ['TSA', 'EXP']],
    [itManager.id, ['TSA', 'EXP']],
    [hrManager.id, ['TSA']],
    [employee.id, ['TSA']],
  ];
  await prisma.userCompany.createMany({
    data: accesoEmpresas.flatMap(([userId, codigos]) => codigos.map((c) => ({ userId, companyId: empresaId[c]! }))),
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
      companyId: empresaId[emp]!,
      moduleId: moduloId[modulo]!,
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
  console.log('- Empresas: TSA, EXP · Módulos del portal: ' + modulos.length);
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
