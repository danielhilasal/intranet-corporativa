import type { ReactNode } from 'react';
import type { NivelPermiso, Tono } from '../types';

/* Clases completas (no concatenadas) para que Tailwind las detecte al compilar. */
export const FONDO_TONO: Record<Tono, string> = {
  exito: 'bg-success-container text-on-success-container',
  advertencia: 'bg-warning-container text-on-warning-container',
  error: 'bg-error-container text-on-error-container',
  info: 'bg-primary-tint text-on-primary-tint',
};

export const PUNTO_TONO: Record<Tono, string> = {
  exito: 'bg-success',
  advertencia: 'bg-warning',
  error: 'bg-error',
  info: 'bg-primary',
};

export const TEXTO_TONO: Record<Tono, string> = {
  exito: 'text-success',
  advertencia: 'text-warning',
  error: 'text-error',
  info: 'text-primary',
};

interface InsigniaProps {
  tono: Tono;
  children: ReactNode;
  /** 'pildora' = estados de acceso (rounded-full); 'etiqueta' = indicadores de módulo (rounded-xs). */
  forma?: 'pildora' | 'etiqueta';
  punto?: boolean;
}

export function Insignia({ tono, children, forma = 'pildora', punto = false }: InsigniaProps) {
  const radio = forma === 'pildora' ? 'rounded-full py-gutter-xs' : 'rounded-xs py-0.5';
  return (
    <span className={`inline-flex items-center gap-gutter-xs px-gutter-sm font-label text-label-md ${radio} ${FONDO_TONO[tono]}`}>
      {punto && <span className={`h-2 w-2 rounded-full ${PUNTO_TONO[tono]}`} aria-hidden="true" />}
      {children}
    </span>
  );
}

const NIVELES: Record<NivelPermiso, { tono: Tono; texto: string }> = {
  total: { tono: 'exito', texto: 'Acceso total' },
  lectura: { tono: 'advertencia', texto: 'Solo lectura' },
  ninguno: { tono: 'error', texto: 'Sin acceso' },
};

export function InsigniaNivel({ nivel }: { nivel: NivelPermiso }) {
  const { tono, texto } = NIVELES[nivel];
  return <Insignia tono={tono}>{texto}</Insignia>;
}
