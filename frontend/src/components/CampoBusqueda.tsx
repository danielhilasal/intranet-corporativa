import type { InputHTMLAttributes } from 'react';
import { Icono } from './Icono';

interface CampoBusquedaProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  etiqueta: string;
  iconoDerecha?: boolean;
}

/** input-field-icon de Stitch: búsqueda con lupa y etiqueta accesible. */
export function CampoBusqueda({ etiqueta, iconoDerecha = false, className = '', ...resto }: CampoBusquedaProps) {
  return (
    <div className={`relative ${className}`}>
      <Icono
        nombre="search"
        tamano={18}
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-on-surface-variant ${iconoDerecha ? 'right-3' : 'left-3'}`}
      />
      <input type="search" aria-label={etiqueta} className={`campo ${iconoDerecha ? 'pr-9' : 'pl-9'}`} {...resto} />
    </div>
  );
}
