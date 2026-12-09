import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { MODO_DEMO, useAuth } from './AuthContext';

interface ValorSocket {
  socket: Socket | null;
  conectado: boolean;
}

const SocketContext = createContext<ValorSocket>({ socket: null, conectado: false });

/**
 * Conexión Socket.io con reconexión agresiva para VPN y redes móviles (CLAUDE.md §3.4).
 * Ruta relativa: Nginx enruta /socket.io al backend. El JWT viaja en el handshake (auth.token).
 */
export function SocketProvider({ children }: { children: ReactNode }) {
  const { tokenAcceso } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [conectado, setConectado] = useState(false);

  useEffect(() => {
    // En modo demo no hay JWT válido: el backend rechazaría el handshake.
    if (!tokenAcceso || MODO_DEMO) return;

    const s = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      auth: { token: tokenAcceso },
    });

    s.on('connect', () => setConectado(true));
    s.on('disconnect', () => setConectado(false));
    setSocket(s);

    return () => {
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
      setConectado(false);
    };
  }, [tokenAcceso]);

  return <SocketContext.Provider value={{ socket, conectado }}>{children}</SocketContext.Provider>;
}

export function useSocket(): ValorSocket {
  return useContext(SocketContext);
}
