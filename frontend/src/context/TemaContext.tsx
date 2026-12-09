import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Tema = 'oscuro' | 'claro';

interface ValorTema {
  tema: Tema;
  alternarTema: () => void;
}

const CLAVE = 'intranet.tema';
const TemaContext = createContext<ValorTema | null>(null);

function temaInicial(): Tema {
  try {
    return localStorage.getItem(CLAVE) === 'claro' ? 'claro' : 'oscuro';
  } catch {
    return 'oscuro'; // Navegadores de TV sin localStorage: modo oscuro por defecto (Stitch).
  }
}

export function TemaProvider({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>(temaInicial);

  useEffect(() => {
    document.documentElement.classList.toggle('tema-claro', tema === 'claro');
    try {
      localStorage.setItem(CLAVE, tema);
    } catch {
      // Sin almacenamiento: el tema dura solo la sesión.
    }
  }, [tema]);

  const alternarTema = useCallback(() => setTema((t) => (t === 'oscuro' ? 'claro' : 'oscuro')), []);

  return <TemaContext.Provider value={{ tema, alternarTema }}>{children}</TemaContext.Provider>;
}

export function useTema(): ValorTema {
  const valor = useContext(TemaContext);
  if (!valor) throw new Error('useTema debe usarse dentro de <TemaProvider>');
  return valor;
}
