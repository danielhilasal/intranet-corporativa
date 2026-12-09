import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { establecerToken, registrarExpiracion, renovarSesion, solicitar } from '../api/cliente';
import { USUARIO_DEMO } from '../data/demo';
import type { LoginSolicitud, SesionRespuesta, UsuarioSesion } from '../types';

/**
 * Modo demo: activo en `npm run dev` mientras el backend no tenga /api/auth.
 * Se desactiva con VITE_MODO_DEMO=false y nunca aplica en el build de producción.
 */
export const MODO_DEMO = import.meta.env.DEV && import.meta.env.VITE_MODO_DEMO !== 'false';

const CLAVE_DEMO = 'intranet.sesion-demo';

interface ValorAuth {
  usuario: UsuarioSesion | null;
  tokenAcceso: string | null;
  cargando: boolean;
  iniciarSesion: (datos: LoginSolicitud) => Promise<void>;
  cerrarSesion: () => Promise<void>;
}

const AuthContext = createContext<ValorAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [tokenAcceso, setTokenAcceso] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const aplicarSesion = useCallback((sesion: SesionRespuesta | null) => {
    establecerToken(sesion?.accessToken ?? null);
    setTokenAcceso(sesion?.accessToken ?? null);
    setUsuario(sesion?.usuario ?? null);
  }, []);

  // Al cargar la página se intenta recuperar la sesión (cookie de refresh o sesión demo).
  useEffect(() => {
    registrarExpiracion(() => aplicarSesion(null));

    if (MODO_DEMO) {
      try {
        const guardada = sessionStorage.getItem(CLAVE_DEMO);
        if (guardada) aplicarSesion(JSON.parse(guardada) as SesionRespuesta);
      } catch {
        // Sesión demo corrupta o sin sessionStorage: se pide login.
      }
      setCargando(false);
      return;
    }

    void renovarSesion().then((sesion) => {
      aplicarSesion(sesion);
      setCargando(false);
    });
  }, [aplicarSesion]);

  const iniciarSesion = useCallback(
    async (datos: LoginSolicitud) => {
      if (MODO_DEMO) {
        const sesion: SesionRespuesta = {
          accessToken: 'demo',
          usuario: { ...USUARIO_DEMO, empresaActiva: datos.empresa },
        };
        sessionStorage.setItem(CLAVE_DEMO, JSON.stringify(sesion));
        aplicarSesion(sesion);
        return;
      }
      const sesion = await solicitar<SesionRespuesta>('/auth/login', { method: 'POST', json: datos });
      aplicarSesion(sesion);
    },
    [aplicarSesion],
  );

  const cerrarSesion = useCallback(async () => {
    if (MODO_DEMO) {
      sessionStorage.removeItem(CLAVE_DEMO);
    } else {
      try {
        await solicitar<void>('/auth/logout', { method: 'POST' });
      } catch {
        // Aunque falle el backend, la sesión local se cierra igual.
      }
    }
    aplicarSesion(null);
  }, [aplicarSesion]);

  const valor = useMemo(
    () => ({ usuario, tokenAcceso, cargando, iniciarSesion, cerrarSesion }),
    [usuario, tokenAcceso, cargando, iniciarSesion, cerrarSesion],
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth(): ValorAuth {
  const valor = useContext(AuthContext);
  if (!valor) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return valor;
}
