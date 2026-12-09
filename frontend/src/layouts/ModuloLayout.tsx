import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BotonTema } from '../components/BotonTema';
import { CampoBusqueda } from '../components/CampoBusqueda';
import { Icono } from '../components/Icono';
import { LogoHilasal } from '../components/LogoHilasal';
import { useAuth } from '../context/AuthContext';
import { buscarEmpresa } from '../data/demo';
import type { OpcionModulo } from '../types';

interface ModuloLayoutProps {
  departamento: string;
  opciones: OpcionModulo[];
  placeholderBusqueda: string;
  children: ReactNode;
}

function esEscritorio(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
}

/**
 * Layout de módulo departamental: barra lateral colapsable con las opciones del módulo
 * + barra superior (Volver, búsqueda, tema). En móvil la barra lateral inicia oculta.
 */
export function ModuloLayout({ departamento, opciones, placeholderBusqueda, children }: ModuloLayoutProps) {
  const { usuario, cerrarSesion } = useAuth();
  const navegar = useNavigate();
  const [lateralAbierta, setLateralAbierta] = useState(esEscritorio);
  const [opcionActiva, setOpcionActiva] = useState(opciones[0]?.id ?? '');

  if (!usuario) return null;
  const empresa = buscarEmpresa(usuario.empresaActiva);

  const salir = async () => {
    await cerrarSesion();
    navegar('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {lateralAbierta && (
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-outline-variant bg-surface-container-lowest lg:w-72 lg:border-b-0 lg:border-r">
          <div className="flex flex-col gap-gutter-md p-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-sm">
              <LogoHilasal alto="h-5" />
              <button
                type="button"
                onClick={() => setLateralAbierta(false)}
                aria-label="Ocultar panel izquierdo"
                title="Ocultar panel"
                className="foco inline-flex h-11 w-11 items-center justify-center rounded-sm text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-on-surface"
              >
                <Icono nombre="menu_open" />
              </button>
            </div>

            <div className="flex flex-col gap-0.5 rounded-sm bg-primary-tint/60 px-gutter-sm py-gutter-xs">
              <span className="font-label text-label-md text-primary">{departamento}</span>
              <span className="text-body-sm text-on-surface-variant">{empresa.nombre}</span>
            </div>

            <nav className="flex flex-col gap-0.5" aria-label={`Opciones de ${departamento}`}>
              {opciones.map((o) => {
                const activa = o.id === opcionActiva;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setOpcionActiva(o.id)}
                    aria-current={activa ? 'page' : undefined}
                    className={`foco flex min-h-11 w-full items-center gap-gutter-sm rounded-sm px-gutter-sm text-left font-label text-label-md transition-colors duration-state-change ${
                      activa ? 'bg-surface-container text-primary' : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                  >
                    <Icono nombre={o.icono} tamano={18} />
                    {o.etiqueta}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col gap-gutter-sm border-t border-outline-variant p-gutter-md">
            {usuario.rol === 'ADMIN' && (
              <Link
                to="/admin/permisos"
                className="foco flex min-h-11 items-center gap-gutter-sm rounded-sm px-gutter-sm font-label text-label-md text-on-surface-variant transition-colors duration-state-change hover:text-primary"
              >
                <Icono nombre="admin_panel_settings" tamano={18} />
                Permisos del portal
              </Link>
            )}
            <div className="flex items-center justify-between gap-gutter-sm border-t border-outline-variant px-gutter-sm pt-gutter-xs">
              <div className="flex min-w-0 flex-col">
                <span className="font-label text-label-md text-on-surface">{usuario.nombreCompleto}</span>
                <span className="font-mono text-mono-sm text-on-surface-variant">{usuario.codigoEmpleado ?? usuario.usuario}</span>
              </div>
              <button
                type="button"
                onClick={() => void salir()}
                aria-label="Cerrar sesión"
                className="foco inline-flex h-11 w-11 items-center justify-center text-on-surface-variant hover:text-primary"
              >
                <Icono nombre="logout" tamano={18} />
              </button>
            </div>
          </div>
        </aside>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface px-gutter-md py-gutter-sm sm:px-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            {!lateralAbierta && (
              <button
                type="button"
                onClick={() => setLateralAbierta(true)}
                aria-label="Mostrar panel izquierdo"
                className="foco inline-flex min-h-11 items-center gap-gutter-xs rounded-sm border border-outline-variant bg-surface-container-lowest px-gutter-sm text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
              >
                <Icono nombre="dock_to_right" tamano={18} />
                <span className="font-label text-label-md">Menú</span>
              </button>
            )}
            <Link
              to="/"
              className="foco inline-flex min-h-11 items-center gap-gutter-xs font-label text-label-lg text-on-surface transition-colors duration-state-change hover:text-primary"
            >
              <Icono nombre="chevron_left" tamano={18} />
              Volver
            </Link>
          </div>

          <div className="flex w-full items-center gap-gutter-sm sm:w-auto">
            <CampoBusqueda etiqueta={placeholderBusqueda} placeholder={placeholderBusqueda} iconoDerecha className="flex-1 sm:w-72" />
            <BotonTema conTexto="md" />
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-gutter-md px-gutter-md py-gutter-md sm:px-gutter-lg">{children}</main>
      </div>
    </div>
  );
}
