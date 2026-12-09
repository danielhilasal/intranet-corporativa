// Traducción entre los enums de la base y los valores que usa el frontend
// (AreaOperativa y NivelPermiso en frontend/src/types/index.ts).
import { ModuleArea, PermissionLevel } from '@prisma/client';

export type AreaDto = 'produccion' | 'comercial' | 'admin';
export type NivelDto = 'total' | 'lectura' | 'ninguno';

const AREA: Record<ModuleArea, AreaDto> = {
  PRODUCCION: 'produccion',
  COMERCIAL: 'comercial',
  ADMINISTRACION: 'admin',
};

export const areaDto = (area: ModuleArea): AreaDto => AREA[area];

export const nivelDto = (nivel: PermissionLevel | null | undefined): NivelDto =>
  nivel === PermissionLevel.FULL ? 'total' : nivel === PermissionLevel.READ ? 'lectura' : 'ninguno';

/** null = quitar el permiso (el módulo deja de mostrarse). */
export const nivelDesdeDto = (nivel: NivelDto): PermissionLevel | null =>
  nivel === 'total' ? PermissionLevel.FULL : nivel === 'lectura' ? PermissionLevel.READ : null;

export interface ModuloPortalDto {
  id: string; // Código estable del módulo (ej. "tintoreria")
  nombre: string;
  descripcion: string;
  icono: string;
  area: AreaDto;
  nivel: NivelDto;
  ruta?: string;
}
