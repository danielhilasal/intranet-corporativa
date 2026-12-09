/**
 * DATOS DE EJEMPLO tomados de las pantallas de Google Stitch (proyecto "Portal HILASAL").
 * No son datos reales de planta: se reemplazan por llamadas a /api cuando existan los módulos
 * del backend. Textos como dirección, extensión de soporte y versión del portal los generó Stitch
 * y deben verificarse antes de producción.
 */
import type {
  CodigoEmpresa,
  ColaboradorPermisos,
  DepartamentoPermisos,
  DepartamentoPortal,
  DetalleEntidad,
  Empresa,
  OpcionModulo,
  UsuarioSesion,
} from '../types';

export const CONFIG_PORTAL = {
  direccion: 'HILASAL · Km. 32 Carretera a Santa Ana, San Juan Opico, El Salvador', // verificar
  soporte: 'Soporte técnico: Sistemas · Ext. 1201', // verificar
  version: 'Portal Intranet v0.1',
};

export const EMPRESAS: Empresa[] = [
  {
    codigo: 'TSA',
    nombre: 'Textiles San Andrés, S.A. de C.V.',
    nombreCorto: 'Textiles San Andrés',
    descripcion: 'Planta textil · San Juan Opico',
  },
  {
    codigo: 'EXP',
    nombre: 'Exportadora TSA',
    nombreCorto: 'Exportadora TSA',
    descripcion: 'Comercio exterior y embarques',
  },
];

export function buscarEmpresa(codigo: CodigoEmpresa): Empresa {
  return EMPRESAS.find((e) => e.codigo === codigo) ?? EMPRESAS[0]!;
}

export const USUARIO_DEMO: Omit<UsuarioSesion, 'empresaActiva'> = {
  id: '00000000-0000-0000-0000-000000001042',
  nombreCompleto: 'Carlos Martínez',
  codigoEmpleado: 'EMP-1042',
  cargo: 'Jefe de Turno · Producción',
  rol: 'ADMIN',
  empresasAutorizadas: ['TSA', 'EXP'],
};

export const DEPARTAMENTOS_PORTAL: DepartamentoPortal[] = [
  // Producción y Manufactura
  { id: 'hilados', nombre: 'Hilados', descripcion: 'Control de husos, títulos y lotes de algodón.', icono: 'spool', area: 'produccion', nivel: 'total' },
  { id: 'tejidos', nombre: 'Tejidos', descripcion: 'Órdenes de telar y eficiencia de tejido.', icono: 'texture', area: 'produccion', nivel: 'total' },
  { id: 'tintoreria', nombre: 'Tintorería', descripcion: 'Recetas de teñido, colorimetría y tinas.', icono: 'palette', area: 'produccion', nivel: 'total', ruta: '/modulos/tintoreria' },
  { id: 'estampado', nombre: 'Estampado', descripcion: 'Diseños de colección, pantallas y turnos.', icono: 'layers', area: 'produccion', nivel: 'lectura' },
  { id: 'costureria', nombre: 'Costurería', descripcion: 'Líneas de costura, ruedos y productividad.', icono: 'content_cut', area: 'produccion', nivel: 'total' },
  { id: 'calidad', nombre: 'Control de Calidad', descripcion: 'Inspección de lote, OEKO-TEX y defectos.', icono: 'verified', area: 'produccion', nivel: 'total', ruta: '/modulos/control-calidad' },
  { id: 'confecciones', nombre: 'Módulo y Confecciones', descripcion: 'Ensamble de batas, sets y confección especial.', icono: 'checkroom', area: 'produccion', nivel: 'total' },
  { id: 'empaque', nombre: 'Empaque Especial', descripcion: 'Etiquetado retail, kits y empaque export.', icono: 'inventory_2', area: 'produccion', nivel: 'lectura' },
  // Comercial y Logística
  { id: 'bodega', nombre: 'Bodega', descripcion: 'Inventarios de materia prima y producto terminado.', icono: 'warehouse', area: 'comercial', nivel: 'total' },
  { id: 'ventas', nombre: 'Ventas', descripcion: 'Pedidos locales, salas de venta y clientes.', icono: 'storefront', area: 'comercial', nivel: 'lectura' },
  { id: 'embarques', nombre: 'Embarques', descripcion: 'Despachos, contenedores y aduanas TSA.', icono: 'local_shipping', area: 'comercial', nivel: 'total' },
  // Administración y Soporte
  { id: 'compras', nombre: 'Compras', descripcion: 'Requisiciones, proveedores e insumos.', icono: 'shopping_cart', area: 'admin', nivel: 'lectura' },
  { id: 'rrhh', nombre: 'RRHH', descripcion: 'Boletas, permisos, turnos y comunicados.', icono: 'groups', area: 'admin', nivel: 'total' },
  { id: 'ecologia', nombre: 'Ecología', descripcion: 'Tratamiento de agua y metas sostenibles.', icono: 'eco', area: 'admin', nivel: 'total' },
  { id: 'seguridad', nombre: 'Seguridad Industrial', descripcion: 'Protocolos de planta, EPP e incidentes.', icono: 'health_and_safety', area: 'admin', nivel: 'total' },
  { id: 'mantenimiento', nombre: 'Mantenimiento', descripcion: 'Órdenes preventivas y maquinaria textil.', icono: 'build', area: 'admin', nivel: 'total' },
];

export const AREAS: { id: 'produccion' | 'comercial' | 'admin'; nombre: string }[] = [
  { id: 'produccion', nombre: 'Producción y Manufactura' },
  { id: 'comercial', nombre: 'Comercial y Logística' },
  { id: 'admin', nombre: 'Administración y Soporte' },
];

/* ---------------- Administrador de Permisos ---------------- */

export const TOTAL_MODULOS_PORTAL = 19;

export const COLABORADORES: ColaboradorPermisos[] = [
  { id: 'u1042', nombre: 'Carlos Martínez', codigo: 'EMP-1042', cargo: 'Jefe de Turno · Producción', empresas: { TSA: true, EXP: true }, modulosActivos: 16, modulosTotales: TOTAL_MODULOS_PORTAL },
  { id: 'u1108', nombre: 'Ana Lucía Méndez', codigo: 'EMP-1108', cargo: 'Analista de Exportaciones', empresas: { TSA: false, EXP: true }, modulosActivos: 6, modulosTotales: TOTAL_MODULOS_PORTAL },
  { id: 'u0894', nombre: 'Roberto Quintanilla', codigo: 'EMP-0894', cargo: 'Supervisor de Tintorería', empresas: { TSA: true, EXP: false }, modulosActivos: 5, modulosTotales: TOTAL_MODULOS_PORTAL },
  { id: 'u1215', nombre: 'Sofía Hernández', codigo: 'EMP-1215', cargo: 'Contadora General', empresas: { TSA: true, EXP: true }, modulosActivos: 8, modulosTotales: TOTAL_MODULOS_PORTAL },
  { id: 'u1302', nombre: 'Diego Morales', codigo: 'EMP-1302', cargo: 'Técnico de Mantenimiento', empresas: { TSA: true, EXP: false }, modulosActivos: 4, modulosTotales: TOTAL_MODULOS_PORTAL },
];

export const CATALOGO_PERMISOS: Record<CodigoEmpresa, DepartamentoPermisos[]> = {
  TSA: [
    { nombre: 'Hilados', area: 'Producción', habilitado: true, modulos: [
      { nombre: 'Control de Husos', nivel: 'total' },
      { nombre: 'Lotes de Algodón', nivel: 'total' },
      { nombre: 'Reportes de Merma', nivel: 'lectura' },
    ] },
    { nombre: 'Tejidos', area: 'Producción', habilitado: true, modulos: [
      { nombre: 'Órdenes de Telar', nivel: 'total' },
      { nombre: 'Eficiencia por Turno', nivel: 'lectura' },
    ] },
    { nombre: 'Tintorería', area: 'Producción', habilitado: true, modulos: [
      { nombre: 'Recetas de Teñido', nivel: 'total' },
      { nombre: 'Control de Tinas', nivel: 'total' },
    ] },
    { nombre: 'Control de Calidad', area: 'Producción', habilitado: true, modulos: [
      { nombre: 'Inspección de Lotes', nivel: 'total' },
      { nombre: 'Certificaciones OEKO-TEX', nivel: 'lectura' },
      { nombre: 'Auditoría de Turno', nivel: 'total' },
    ] },
    { nombre: 'RRHH', area: 'Administración', habilitado: true, modulos: [
      { nombre: 'Boletas de Pago', nivel: 'total' },
      { nombre: 'Permisos y Vacaciones', nivel: 'total' },
      { nombre: 'Comunicados Internos', nivel: 'lectura' },
    ] },
    { nombre: 'Contabilidad', area: 'Administración', habilitado: false, modulos: [
      { nombre: 'Estados Financieros', nivel: 'ninguno' },
      { nombre: 'Libros Fiscales', nivel: 'ninguno' },
    ] },
  ],
  EXP: [
    { nombre: 'Embarques', area: 'Comercial y Logística', habilitado: true, modulos: [
      { nombre: 'Despacho de Contenedores', nivel: 'total' },
      { nombre: 'Documentos Aduanales', nivel: 'total' },
    ] },
    { nombre: 'Ventas', area: 'Comercial y Logística', habilitado: true, modulos: [
      { nombre: 'Pedidos Exportación', nivel: 'lectura' },
      { nombre: 'Catálogo Clientes USA/LATAM', nivel: 'lectura' },
    ] },
    { nombre: 'Bodega', area: 'Comercial y Logística', habilitado: true, modulos: [
      { nombre: 'Inventario Producto Terminado', nivel: 'total' },
    ] },
  ],
};

/* ---------------- Módulo: Control de Calidad ---------------- */

export const OPCIONES_CALIDAD: OpcionModulo[] = [
  { id: 'resumen', etiqueta: 'Resumen del lote', icono: 'dashboard' },
  { id: 'inspeccion', etiqueta: 'Inspección de Lotes', icono: 'fact_check' },
  { id: 'ordenes', etiqueta: 'Órdenes de Control', icono: 'assignment_turned_in' },
  { id: 'oeko', etiqueta: 'Certificaciones OEKO-TEX', icono: 'workspace_premium' },
  { id: 'laboratorio', etiqueta: 'Laboratorio Textil', icono: 'science' },
  { id: 'reportes', etiqueta: 'Reportes de Turno', icono: 'summarize' },
];

export const DETALLE_CALIDAD: DetalleEntidad = {
  icono: 'verified',
  categoria: 'Control de Calidad · Toalla de Baño',
  titulo: 'Toalla Prestige 500g',
  codigo: 'LT-2026-841 · Algodón 100%',
  metadatos: [
    { etiqueta: 'Empresa', valor: 'Textiles San Andrés' },
    { etiqueta: 'Planta', valor: 'Nave B · Telares y Tintorería' },
    { etiqueta: 'Ingreso', valor: '08/12/2026' },
  ],
  estado: { texto: 'Aprobado', tono: 'exito' },
  indicadores: [
    { etiqueta: 'Certificación', valor: 'OEKO-TEX 100', insignia: 'exito' },
    { etiqueta: 'Muestra', valor: 'Observación menor', insignia: 'error' },
  ],
  pestanas: ['Resumen', 'Historial de pruebas', 'Orden de producción', 'Muestras', 'Eventos', 'Notas', 'Documentos'],
  estadoActual: {
    texto: 'Liberado',
    tono: 'exito',
    detalle: 'Última revisión hoy, 09:14',
    metricas: [
      { etiqueta: 'Gramaje medido', valor: '502 g/m²' },
      { etiqueta: 'Aprobación (30 días)', valor: '97.4%' },
      { etiqueta: 'Última incidencia', valor: 'Hoy, 08:42' },
    ],
  },
  informacion: {
    titulo: 'Información del lote',
    filas: [
      { etiqueta: 'Colección', valor: 'Prestige 500g' },
      { etiqueta: 'Código', valor: 'LT-2026-841', mono: true },
      { etiqueta: 'Destino', valor: 'Exportadora TSA' },
      { etiqueta: 'Ubicación', valor: 'Nave B · Telar 04' },
      { etiqueta: 'Turno', valor: 'Turno A' },
      { etiqueta: 'Certificado', valor: 'Por renovar', insignia: 'error' },
    ],
  },
  alerta: {
    etiqueta: 'Observación recurrente',
    titulo: 'Desviación de tono en orilla',
    ocurrencias: '3 ocurrencias en los últimos 30 días',
    recomendacion: 'Última calibración de tina: hace 4 días. Se recomienda validar pH en Tintorería.',
  },
  eventos: [
    { fecha: 'Hoy 08:42', texto: 'Variación de tono en orilla', tono: 'error' },
    { fecha: '06/12 14:21', texto: 'Tensión irregular en ruedo', tono: 'error' },
    { fecha: '03/12 10:07', texto: 'Alerta de humedad en hilado', tono: 'advertencia' },
    { fecha: '29/11 16:33', texto: 'Prueba de absorción aprobada', tono: 'exito' },
  ],
  historial: {
    titulo: 'Historial de inspecciones',
    filas: [
      { encabezado: '04/12/2026 · R. Quintanilla', detalle: 'Inspección post-tintorería sin defectos' },
      { encabezado: '28/11/2026 · C. Martínez', detalle: 'Calibración de peso en telar 04' },
    ],
  },
  orden: {
    titulo: 'Orden de control activa',
    estado: 'En proceso',
    codigo: 'OC-28491',
    fecha: 'Creada 08/12/2026',
    descripcion: 'Validación de solidez y gramaje antes de traslado a Empaque Especial.',
    lista: [
      { texto: 'Confirmar identidad del lote', hecho: true },
      { texto: 'Revisar historial de teñido', hecho: true },
      { texto: 'Inspeccionar costuras de ruedo', hecho: false },
      { texto: 'Validar etiqueta OEKO-TEX', hecho: false },
      { texto: 'Documentar liberación final', hecho: false },
    ],
  },
  insumos: {
    titulo: 'Muestras requeridas',
    filas: [
      { nombre: 'Patrón Blanco #01', disponible: '2 disp.' },
      { nombre: 'Tira reactiva pH', disponible: null },
      { nombre: 'Etiqueta Export TSA', disponible: '500 disp.' },
    ],
  },
  nota: 'Tono estabilizado tras ajuste en tina 03. Mantener muestreo cada 200 piezas durante el Turno B.',
};

/* ---------------- Módulo: Tintorería ---------------- */

export const OPCIONES_TINTORERIA: OpcionModulo[] = [
  { id: 'kpis', etiqueta: 'Dashboard KPIs del departamento', icono: 'monitoring' },
  { id: 'programa', etiqueta: 'Programa', icono: 'event_note' },
  { id: 'plan-dia', etiqueta: 'Plan del día', icono: 'today' },
  { id: 'orden-trabajo', etiqueta: 'Orden de trabajo', icono: 'assignment' },
  { id: 'calendario', etiqueta: 'Calendario de máquinas', icono: 'calendar_month' },
  { id: 'orden-maquina', etiqueta: 'Orden por máquina', icono: 'list_alt' },
  { id: 'tela-tipo', etiqueta: 'Tela por tipo', icono: 'texture' },
  { id: 'capacidad', etiqueta: 'Capacidad', icono: 'speed' },
  { id: 'mi-plan', etiqueta: 'Mi plan', icono: 'person_check' },
  { id: 'plan-diario', etiqueta: 'Plan diario', icono: 'view_day' },
  { id: 'reprocesos', etiqueta: 'Reprocesos', icono: 'replay' },
  { id: 'prioridad', etiqueta: 'Prioridad', icono: 'priority_high' },
  { id: 'tenidas', etiqueta: 'Ya teñidas', icono: 'check_circle' },
  { id: 'parametros', etiqueta: 'Parámetros', icono: 'tune' },
  { id: 'maquinas', etiqueta: 'Máquinas', icono: 'precision_manufacturing' },
  { id: 'cat-tipo', etiqueta: 'Catálogos de tipo', icono: 'category' },
  { id: 'cat-colores', etiqueta: 'Catálogos colores', icono: 'palette' },
];

export const DETALLE_TINTORERIA: DetalleEntidad = {
  icono: 'palette',
  categoria: 'Tintorería · Jets Alta Presión',
  titulo: 'Tina Jets 03',
  codigo: 'TN-JETS-03 · Cap. 600 kg',
  metadatos: [
    { etiqueta: 'Empresa', valor: 'Textiles San Andrés' },
    { etiqueta: 'Planta', valor: 'Nave C · Tintorería' },
    { etiqueta: 'Inicio', valor: '08/12/2026' },
  ],
  estado: { texto: 'En operación', tono: 'exito' },
  indicadores: [
    { etiqueta: 'Receta', valor: 'Índigo #412', insignia: 'exito' },
    { etiqueta: 'Bomba', valor: 'Revisar sello', insignia: 'error' },
  ],
  pestanas: ['Resumen', 'Historial de baños', 'Orden de teñido', 'Colorantes', 'Eventos', 'Notas', 'Documentos'],
  estadoActual: {
    texto: 'En operación',
    tono: 'exito',
    detalle: 'Ciclo térmico activo hoy, 09:30',
    metricas: [
      { etiqueta: 'Temperatura baño', valor: '98.5 °C' },
      { etiqueta: 'Disponibilidad (30 días)', valor: '98.2%' },
      { etiqueta: 'Última alerta', valor: 'Hoy, 07:15' },
    ],
  },
  informacion: {
    titulo: 'Información de la tina',
    filas: [
      { etiqueta: 'Equipo', valor: 'Jets Alta Presión 03' },
      { etiqueta: 'Código', valor: 'TN-JETS-03', mono: true },
      { etiqueta: 'Receta activa', valor: 'Azul Índigo #412' },
      { etiqueta: 'Ubicación', valor: 'Nave C · Línea 2' },
      { etiqueta: 'Supervisor', valor: 'R. Quintanilla' },
      { etiqueta: 'Calibración', valor: 'Vigente', insignia: 'exito' },
    ],
  },
  alerta: {
    etiqueta: 'Observación recurrente',
    titulo: 'Variación de presión en bomba',
    ocurrencias: '2 ocurrencias en los últimos 30 días',
    recomendacion: 'Última revisión de Mantenimiento: hace 6 días. Programar cambio de sello mecánico.',
  },
  eventos: [
    { fecha: 'Hoy 07:15', texto: 'Pico de presión en bomba B', tono: 'advertencia' },
    { fecha: '06/12 18:10', texto: 'Descarga de baño pH 6.8 estable', tono: 'exito' },
    { fecha: '04/12 11:20', texto: 'Desviación térmica en pre-blanqueo', tono: 'error' },
    { fecha: '01/12 09:05', texto: 'Aprobación espectrofotómetro Delta-E', tono: 'exito' },
  ],
  historial: {
    titulo: 'Historial de baños',
    filas: [
      { encabezado: '07/12/2026 · R. Quintanilla', detalle: 'Teñido Turquesa Playa #208 · 540 kg' },
      { encabezado: '05/12/2026 · J. Mendoza', detalle: 'Blanqueo óptico Toalla Prestige · 580 kg' },
    ],
  },
  orden: {
    titulo: 'Orden de teñido activa',
    estado: 'En proceso',
    codigo: 'OT-31042',
    fecha: 'Creada 08/12/2026',
    descripcion: 'Teñido reactivo Azul Índigo #412 para lote LT-2026-845 (Toalla Elite).',
    lista: [
      { texto: 'Verificar peso de tela en crudo', hecho: true },
      { texto: 'Dosificar colorantes y auxiliares', hecho: true },
      { texto: 'Medir pH inicial del baño', hecho: true },
      { texto: 'Validar muestra en colorimetría', hecho: false },
      { texto: 'Autorizar descarga y secado', hecho: false },
    ],
  },
  insumos: {
    titulo: 'Colorantes y químicos',
    filas: [
      { nombre: 'Colorante Índigo Reactivo', disponible: '42 kg disp.' },
      { nombre: 'Sal industrial refinada', disponible: null },
      { nombre: 'Humectante textil', disponible: '18 L disp.' },
    ],
  },
  nota: 'Baño estabilizado a 98.5 °C. Solicitar reposición de sal industrial a Bodega antes de iniciar Turno B.',
};
