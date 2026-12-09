import type { ButtonHTMLAttributes } from 'react';
import { Icono } from './Icono';

type Variante = 'primario' | 'secundario' | 'contorno' | 'peligro';

const ESTILOS: Record<Variante, string> = {
  primario: 'bg-primary text-on-primary hover:bg-primary/90',
  secundario: 'bg-surface-container-lowest text-primary border border-outline-variant hover:bg-primary-tint',
  contorno: 'bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container',
  peligro: 'bg-surface-container-lowest text-error border border-outline-variant hover:bg-error-container hover:text-on-error-container',
};

interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  icono?: string;
  anchoCompleto?: boolean;
}

/** Botón del sistema de diseño (button-primary / button-secondary de Stitch), área táctil mínima 44px. */
export function Boton({ variante = 'primario', icono, anchoCompleto = false, className = '', children, type = 'button', ...resto }: BotonProps) {
  return (
    <button
      type={type}
      className={`foco inline-flex min-h-11 items-center justify-center gap-gutter-sm rounded-sm px-gutter-md font-label text-label-lg transition-colors duration-state-change disabled:pointer-events-none disabled:opacity-50 ${ESTILOS[variante]} ${anchoCompleto ? 'w-full' : ''} ${className}`}
      {...resto}
    >
      {icono && <Icono nombre={icono} tamano={18} />}
      {children}
    </button>
  );
}
