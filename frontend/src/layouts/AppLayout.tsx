import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BotonTema } from '../components/BotonTema';
import { Icono } from '../components/Icono';
import { LogoHilasal } from '../components/LogoHilasal';
import { useAuth } from '../context/AuthContext';
import { buscarEmpresa, CONFIG_PORTAL } from '../data/demo';

/** Encabezado corporativo + pie compartidos por Portal de Departamentos y Administrador de Permisos. */
export function AppLayout() {
  const { usuario, cerrarSesion } = useAuth();
  const navegar = useNavigate();
  const [menuAbierto, setMenuAbierto] = useState(false);

  if (!usuario) return null; // RutaProtegida garantiza la sesión.
  const empresa = buscarEmpresa(usuario.empresaActiva);
  const enlaces = [
    { a: '/', texto: 'Portal de Departamentos', icono: 'grid_view' },
    ...(usuario.rol === 'ADMIN' ? [{ a: '/admin/permisos', texto: 'Administrador de Permisos', icono: 'admin_panel_settings' }] : []),
  ];
  const iniciales = usuario.nombreCompleto
    .split(' ')
    .slice(0, 2)
    .map((p) => p.charAt(0))
    .join('');

  const salir = async () => {
    await cerrarSesion();
    navegar('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm sm:px-gutter-lg">
          <div className="flex min-w-0 items-center gap-gutter-md">
            <LogoHilasal />
            <span className="hidden h-5 w-px bg-outline-variant sm:inline-block" aria-hidden="true" />
            <div className="hidden items-center gap-gutter-xs rounded-full bg-primary-tint px-gutter-sm py-gutter-xs text-on-primary-tint md:flex">
              <Icono nombre="factory" tamano={16} />
              <span className="font-label text-label-md">{empresa.nombre}</span>
            </div>
          </div>

          <nav className="hidden items-center gap-gutter-sm lg:flex" aria-label="Navegación principal">
            {enlaces.map((e) => (
              <EnlaceNav key={e.a} {...e} />
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-gutter-sm">
            <BotonTema />
            <div className="hidden items-center gap-gutter-sm border-r border-outline-variant pr-gutter-sm sm:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container font-label text-label-md text-on-primary-container">
                {iniciales}
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-md text-on-surface">{usuario.nombreCompleto}</span>
                <span className="font-mono text-mono-sm text-on-surface-variant">{usuario.codigoEmpleado ?? usuario.usuario}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void salir()}
              aria-label="Cambiar empresa o cerrar sesión"
              className="foco inline-flex min-h-11 min-w-11 items-center justify-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-sm text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
            >
              <Icono nombre="logout" tamano={18} />
              <span className="hidden font-label text-label-md sm:inline">Salir</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuAbierto((v) => !v)}
              aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={menuAbierto}
              aria-controls="menu-movil"
              className="foco inline-flex h-11 w-11 items-center justify-center rounded-sm border border-outline-variant bg-surface-container-lowest text-on-surface lg:hidden"
            >
              <Icono nombre={menuAbierto ? 'close' : 'menu'} />
            </button>
          </div>
        </div>

        {menuAbierto && (
          <div id="menu-movil" className="flex flex-col gap-gutter-xs border-t border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm lg:hidden">
            <div className="flex items-center gap-gutter-xs py-gutter-xs text-primary">
              <Icono nombre="factory" tamano={16} />
              <span className="font-label text-label-md">{empresa.nombre}</span>
            </div>
            {enlaces.map((e) => (
              <EnlaceNav key={e.a} {...e} alNavegar={() => setMenuAbierto(false)} />
            ))}
          </div>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg sm:px-gutter-lg">
        <Outlet />
      </main>

      <footer className="mt-gutter-lg border-t border-outline-variant bg-surface-container-lowest">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-gutter-sm px-gutter-md py-gutter-md sm:flex-row sm:px-gutter-lg">
          <p className="text-body-sm text-on-surface-variant">HILASAL · Textiles San Andrés, S.A. de C.V. y Exportadora TSA</p>
          <p className="font-mono text-mono-sm text-on-surface-variant">{CONFIG_PORTAL.soporte}</p>
        </div>
      </footer>
    </div>
  );
}

function EnlaceNav({ a, texto, icono, alNavegar }: { a: string; texto: string; icono: string; alNavegar?: () => void }) {
  return (
    <NavLink
      to={a}
      end
      onClick={alNavegar}
      className={({ isActive }) =>
        `foco inline-flex min-h-11 items-center gap-gutter-xs rounded-sm px-gutter-md font-label text-label-lg transition-colors duration-state-change ${
          isActive ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
        }`
      }
    >
      <Icono nombre={icono} tamano={18} />
      {texto}
    </NavLink>
  );
}
