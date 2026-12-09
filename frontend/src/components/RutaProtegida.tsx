import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { RolUsuario } from '../types';

/** Exige sesión (y opcionalmente un rol). La validación real siempre la hace el backend. */
export function RutaProtegida({ roles }: { roles?: RolUsuario[] }) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();

  if (cargando) {
    return (
      <div className="flex min-h-screen items-center justify-center text-body-md text-on-surface-variant" role="status">
        Verificando sesión…
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />;
  return <Outlet />;
}
