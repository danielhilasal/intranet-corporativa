import { useTema } from '../context/TemaContext';
import { Icono } from './Icono';

/** Selector de modo oscuro / claro (presente en todas las pantallas de Stitch). */
export function BotonTema({ conTexto = 'xl' }: { conTexto?: 'siempre' | 'md' | 'xl' }) {
  const { tema, alternarTema } = useTema();
  const esClaro = tema === 'claro';
  const visibilidad = { siempre: 'inline', md: 'hidden md:inline', xl: 'hidden xl:inline' }[conTexto];

  return (
    <button
      type="button"
      onClick={alternarTema}
      aria-label={esClaro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
      title="Cambiar entre modo oscuro y modo claro"
      className="foco inline-flex min-h-11 min-w-11 items-center justify-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-low px-gutter-sm text-on-surface transition-colors duration-state-change hover:bg-surface-container"
    >
      <Icono nombre={esClaro ? 'dark_mode' : 'light_mode'} tamano={18} className="text-primary" />
      <span className={`${visibilidad} font-label text-label-md`}>{esClaro ? 'Modo oscuro' : 'Modo claro'}</span>
    </button>
  );
}
