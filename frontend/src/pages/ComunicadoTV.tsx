import { useEffect, useState } from 'react';

/**
 * Vista /tv (modo kiosco). Base mínima: reloj y estado vacío.
 * PENDIENTE: recibir comunicados por Socket.io (sala `global`) cuando exista en el backend.
 */
export function ComunicadoTV() {
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setAhora(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="flex flex-1 flex-col justify-between gap-gutter-xl">
      <p className="font-headline text-4xl tabular-nums text-on-surface">
        {ahora.toLocaleDateString('es-SV', { weekday: 'long', day: '2-digit', month: 'long' })} ·{' '}
        {ahora.toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' })}
      </p>
      <section className="rounded-lg border-2 border-outline-variant bg-surface-container-lowest p-gutter-xl">
        <h1 className="font-headline text-4xl text-primary">Comunicados</h1>
        <p className="mt-gutter-md text-2xl text-on-surface-variant">No hay comunicados publicados por ahora.</p>
      </section>
      <p className="text-xl text-on-surface-variant">Pantalla informativa de solo lectura.</p>
    </div>
  );
}
