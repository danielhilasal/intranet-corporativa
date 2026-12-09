interface IconoProps {
  /** Nombre del ícono Material Symbols (debe estar incluido en el subconjunto de la fuente). */
  nombre: string;
  /** Tamaño en px (los diseños de Stitch usan 14–36). */
  tamano?: number;
  className?: string;
}

/** Ícono decorativo. Si el ícono comunica algo, poner el texto en el elemento padre (aria-label). */
export function Icono({ nombre, tamano = 20, className = '' }: IconoProps) {
  return (
    <span className={`material-symbols-outlined shrink-0 ${className}`} style={{ fontSize: tamano }} aria-hidden="true">
      {nombre}
    </span>
  );
}
