import logo from '../assets/logo-hilasal.png';

/** Logo sobre fondo claro fijo (el trazo es azul marino y desaparece sobre el modo oscuro). */
export function LogoHilasal({ alto = 'h-6' }: { alto?: 'h-5' | 'h-6' | 'h-7' | 'h-12' }) {
  return (
    <div className="flex shrink-0 items-center rounded-xs bg-marca-fondo px-2 py-0.5">
      <img src={logo} alt="HILASAL" className={`${alto} w-auto object-contain`} />
    </div>
  );
}
