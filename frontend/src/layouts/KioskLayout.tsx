import { Outlet } from 'react-router-dom';
import { LogoHilasal } from '../components/LogoHilasal';

/**
 * Modo kiosco para Smart TV (/tv): solo lectura, alto contraste, tipografía grande,
 * sin menús ni barras laterales y sin animaciones (CLAUDE.md §3.3).
 */
export function KioskLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-dim text-on-surface">
      <header className="flex items-center justify-between gap-gutter-lg border-b border-outline-variant px-gutter-xl py-gutter-lg">
        <LogoHilasal alto="h-12" />
        <p className="font-headline text-2xl text-on-surface-variant">Intranet Corporativa</p>
      </header>
      <main className="flex flex-1 flex-col px-gutter-xl py-gutter-xl">
        <Outlet />
      </main>
    </div>
  );
}
