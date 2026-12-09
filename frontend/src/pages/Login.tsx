import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErrorApi } from '../api/cliente';
import { Boton } from '../components/Boton';
import { BotonTema } from '../components/BotonTema';
import { Icono } from '../components/Icono';
import { LogoHilasal } from '../components/LogoHilasal';
import { MODO_DEMO, useAuth } from '../context/AuthContext';
import { buscarEmpresa, CONFIG_PORTAL, EMPRESAS } from '../data/demo';
import type { CodigoEmpresa } from '../types';

type Aviso = { tipo: 'info' | 'error'; texto: string } | null;

/** Pantalla Stitch "Login — Selector de Empresa". */
export function Login() {
  const { usuario, iniciarSesion } = useAuth();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const destino = (ubicacion.state as { desde?: string } | null)?.desde ?? '/';

  const [empresa, setEmpresa] = useState<CodigoEmpresa>('TSA');
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [verContrasena, setVerContrasena] = useState(false);
  const [recordar, setRecordar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<Aviso>(null);

  if (usuario) return <Navigate to={destino} replace />;

  const datosEmpresa = buscarEmpresa(empresa);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    setAviso(null);
    try {
      await iniciarSesion({ empresa, usuario: nombreUsuario.trim(), contrasena, recordar });
      navegar(destino, { replace: true });
    } catch (err) {
      // 400/401/403/429 traen un mensaje claro del backend; el resto suele ser red o servidor caído.
      const texto =
        err instanceof ErrorApi && err.estado >= 400 && err.estado < 500
          ? err.message
          : 'No se pudo conectar con el portal. Verifica tu conexión (LAN/VPN) e intenta de nuevo.';
      setAviso({ tipo: 'error', texto });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between px-gutter-md py-gutter-lg sm:px-gutter-lg">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm">
          <LogoHilasal alto="h-7" />
          <span className="hidden h-5 w-px bg-outline-variant sm:inline-block" aria-hidden="true" />
          <p className="hidden text-body-sm text-on-surface-variant sm:block">Intranet Corporativa</p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          <BotonTema conTexto="siempre" />
          <span className="hidden items-center gap-gutter-xs rounded-full border border-outline-variant bg-surface-container-low px-gutter-sm py-gutter-xs sm:inline-flex">
            <Icono nombre="verified_user" tamano={16} className="text-primary" />
            <span className="font-label text-label-md text-on-surface-variant">Acceso controlado</span>
          </span>
        </div>
      </header>

      <main className="mx-auto my-gutter-lg w-full max-w-2xl">
        <section className="flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg sm:p-gutter-xl">
          <header className="flex flex-col gap-gutter-xs">
            <h1 className="text-balance font-headline text-display-lg-mobile text-on-surface sm:text-headline-lg">Ingreso al portal corporativo</h1>
            <p className="text-pretty text-body-md text-on-surface-variant">
              Selecciona tu empresa y accede con las credenciales habilitadas por el administrador del portal.
            </p>
          </header>

          {MODO_DEMO && (
            <p className="rounded-sm border border-outline-variant bg-warning-container/50 px-gutter-md py-gutter-sm text-body-sm text-on-warning-container" role="note">
              Modo demo (VITE_MODO_DEMO=true): cualquier usuario y contraseña ingresan con datos de ejemplo, sin backend.
            </p>
          )}

          <form className="flex flex-col gap-gutter-lg" onSubmit={(e) => void enviar(e)}>
            <div className="flex flex-col gap-gutter-sm">
              <label htmlFor="empresa" className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-md text-on-surface">1. Selecciona la empresa</span>
                <span className="rounded-xs bg-primary-tint px-gutter-xs py-0.5 font-mono text-mono-sm text-primary">{datosEmpresa.codigo}</span>
              </label>
              <div className="relative">
                <Icono nombre="domain" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                <select
                  id="empresa"
                  value={empresa}
                  onChange={(e) => setEmpresa(e.target.value as CodigoEmpresa)}
                  className="campo appearance-none bg-none pl-10 pr-10"
                >
                  {EMPRESAS.map((emp) => (
                    <option key={emp.codigo} value={emp.codigo}>
                      {emp.nombre}
                    </option>
                  ))}
                </select>
                <Icono nombre="expand_more" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
              </div>
              <div className="flex items-center justify-between gap-gutter-sm rounded-sm border border-outline-variant/60 bg-surface-container-low px-gutter-md py-gutter-xs">
                <span className="text-body-sm text-on-surface-variant">{datosEmpresa.descripcion}</span>
                <span className="hidden text-body-sm text-on-surface-variant sm:inline">Catálogo de empresas activas</span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Usuario o código de empleado</span>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="Ej. cmartinez o EMP-1042"
                  value={nombreUsuario}
                  onChange={(e) => setNombreUsuario(e.target.value)}
                  className="campo"
                />
              </label>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <label htmlFor="contrasena" className="font-label text-label-md text-on-surface">
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={() => setVerContrasena((v) => !v)}
                    aria-controls="contrasena"
                    className="foco min-h-11 px-gutter-xs font-label text-label-md text-primary hover:underline"
                  >
                    {verContrasena ? 'Ocultar' : 'Mostrar'}
                  </button>
                </div>
                <input
                  id="contrasena"
                  type={verContrasena ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Ingresa tu contraseña"
                  value={contrasena}
                  onChange={(e) => setContrasena(e.target.value)}
                  className="campo"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-gutter-sm">
                  <input
                    type="checkbox"
                    checked={recordar}
                    onChange={(e) => setRecordar(e.target.checked)}
                    className="foco h-5 w-5 rounded-xs border-outline-variant bg-surface-container-lowest text-primary focus:ring-primary"
                  />
                  <span className="text-body-sm text-on-surface-variant">Mantener sesión activa en este equipo</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setAviso({
                      tipo: 'info',
                      texto: 'Los accesos por empresa y módulos departamentales son asignados únicamente por el administrador del portal en Sistemas / RRHH.',
                    })
                  }
                  className="foco min-h-11 font-label text-label-md text-primary hover:underline"
                >
                  ¿Problemas de acceso?
                </button>
              </div>
            </div>

            {aviso && (
              <div
                className={`flex items-start gap-gutter-sm rounded-sm border border-outline-variant p-gutter-md ${
                  aviso.tipo === 'error' ? 'bg-error-container text-on-error-container' : 'bg-primary-tint text-on-primary-tint'
                }`}
                role={aviso.tipo === 'error' ? 'alert' : 'status'}
              >
                <Icono nombre={aviso.tipo === 'error' ? 'error' : 'info'} className={aviso.tipo === 'error' ? '' : 'text-primary'} />
                <p className="text-body-sm">{aviso.texto}</p>
              </div>
            )}

            <Boton type="submit" icono="login" anchoCompleto disabled={enviando}>
              {enviando ? 'Validando…' : `Ingresar a ${datosEmpresa.nombreCorto}`}
            </Boton>
          </form>

          <footer className="flex items-start gap-gutter-sm border-t border-outline-variant pt-gutter-md">
            <Icono nombre="admin_panel_settings" tamano={18} className="mt-0.5 text-secondary" />
            <p className="text-body-sm text-on-surface-variant">
              Las empresas habilitadas y tus permisos por departamento y módulo son gestionados por el administrador del portal.
            </p>
          </footer>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-gutter-sm text-center sm:flex-row sm:text-left">
        <p className="text-body-sm text-on-surface-variant">{CONFIG_PORTAL.direccion}</p>
        <p className="font-mono text-mono-sm text-on-surface-variant">{CONFIG_PORTAL.version}</p>
      </footer>
    </div>
  );
}
