// prisma/catalogo.ts — Catálogo base compartido por seed.ts (desarrollo) y produccion.ts.
// Idempotente: usa upsert por clave natural (code). No crea usuarios ni permisos.

import { ModuleArea, PrismaClient } from '@prisma/client';

export const DEPARTAMENTOS = [
  { code: 'TI', name: 'Tecnología de la Información' },
  { code: 'RRHH', name: 'Recursos Humanos' },
  { code: 'FIN', name: 'Finanzas y Contabilidad' },
] as const;

export const EMPRESAS = [
  { code: 'TSA', name: 'Textiles San Andrés, S.A. de C.V.', shortName: 'Textiles San Andrés', description: 'Planta textil' },
  { code: 'EXP', name: 'Exportadora TSA, S.A. de C.V.', shortName: 'Exportadora TSA', description: 'Comercio exterior y embarques' },
] as const;

const { PRODUCCION, COMERCIAL, ADMINISTRACION } = ModuleArea;

// Mismo catálogo que muestra el diseño de Stitch (Portal de Departamentos).
export const MODULOS: { code: string; name: string; description: string; icon: string; area: ModuleArea; route?: string }[] = [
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

export interface IdsCatalogo {
  departamento: (code: string) => string;
  empresa: (code: string) => string;
  modulo: (code: string) => string;
}

function buscador(mapa: Record<string, string>, tipo: string) {
  return (code: string): string => {
    const id = mapa[code];
    if (!id) throw new Error(`${tipo} no encontrado: ${code}`);
    return id;
  };
}

/** Crea o actualiza departamentos, empresas y módulos. Devuelve buscadores de id por código. */
export async function sembrarCatalogo(prisma: PrismaClient): Promise<IdsCatalogo> {
  const dept: Record<string, string> = {};
  for (const d of DEPARTAMENTOS) {
    const row = await prisma.department.upsert({
      where: { code: d.code },
      update: { name: d.name, isActive: true },
      create: { code: d.code, name: d.name },
    });
    dept[d.code] = row.id;
  }

  const emp: Record<string, string> = {};
  for (const e of EMPRESAS) {
    const row = await prisma.company.upsert({
      where: { code: e.code },
      update: { name: e.name, shortName: e.shortName, description: e.description },
      create: e,
    });
    emp[e.code] = row.id;
  }

  const mod: Record<string, string> = {};
  for (const [orden, m] of MODULOS.entries()) {
    const datos = { ...m, route: m.route ?? null, sortOrder: (orden + 1) * 10 };
    const row = await prisma.portalModule.upsert({ where: { code: m.code }, update: datos, create: datos });
    mod[m.code] = row.id;
  }

  return {
    departamento: buscador(dept, 'Departamento'),
    empresa: buscador(emp, 'Empresa'),
    modulo: buscador(mod, 'Módulo'),
  };
}
