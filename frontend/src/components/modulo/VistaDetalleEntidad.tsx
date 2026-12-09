import { useState, type ReactNode } from 'react';
import type { DetalleEntidad, ParDato } from '../../types';
import { Icono } from '../Icono';
import { FONDO_TONO, Insignia, PUNTO_TONO, TEXTO_TONO } from '../Insignia';

/**
 * Vista "entidad + bento de 3 columnas" usada por los módulos de Control de Calidad y Tintorería
 * (mismo patrón en ambas pantallas de Stitch; solo cambian los datos).
 */
export function VistaDetalleEntidad({ datos }: { datos: DetalleEntidad }) {
  const [pestana, setPestana] = useState(datos.pestanas[0] ?? '');

  return (
    <div className="flex flex-col gap-gutter-md">
      <ResumenEntidad datos={datos} />

      <nav className="flex items-center gap-gutter-lg overflow-x-auto border-b border-outline-variant" aria-label="Secciones">
        {datos.pestanas.map((p) => {
          const activa = p === pestana;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setPestana(p)}
              aria-current={activa ? 'page' : undefined}
              className={`foco min-h-11 whitespace-nowrap border-b-2 font-label text-label-md ${
                activa ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {p}
            </button>
          );
        })}
      </nav>

      {pestana !== datos.pestanas[0] && (
        <p className="rounded-sm bg-surface-container-low px-gutter-md py-gutter-sm text-body-sm text-on-surface-variant" role="status">
          La sección «{pestana}» se construirá cuando exista su endpoint en el backend. Se muestra el resumen.
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-12">
        <div className="flex flex-col gap-gutter-md lg:col-span-4">
          <TarjetaEstadoActual datos={datos} />
          <Tarjeta titulo={datos.informacion.titulo} accion="Editar">
            <ListaDatos filas={datos.informacion.filas} />
          </Tarjeta>
        </div>

        <div className="flex flex-col gap-gutter-md lg:col-span-4">
          <TarjetaAlerta datos={datos} />
          <Tarjeta titulo="Registro de eventos" accion="Ver todo">
            <ul className="divide-y divide-outline-variant">
              {datos.eventos.map((e) => (
                <li key={`${e.fecha}-${e.texto}`} className="flex items-center gap-gutter-sm py-gutter-xs">
                  <span className="w-20 shrink-0 text-body-sm tabular-nums text-on-surface-variant">{e.fecha}</span>
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${PUNTO_TONO[e.tono]}`} aria-hidden="true" />
                  <span className="text-body-sm text-on-surface">{e.texto}</span>
                </li>
              ))}
            </ul>
          </Tarjeta>
          <Tarjeta titulo={datos.historial.titulo} accion="Ver todo">
            <ul className="divide-y divide-outline-variant">
              {datos.historial.filas.map((f) => (
                <li key={f.encabezado} className="flex items-center justify-between gap-gutter-sm py-gutter-xs">
                  <div className="flex flex-col">
                    <span className="text-body-sm text-on-surface">{f.encabezado}</span>
                    <span className="text-body-sm text-on-surface-variant">{f.detalle}</span>
                  </div>
                  <Icono nombre="chevron_right" tamano={18} className="text-on-surface-variant" />
                </li>
              ))}
            </ul>
          </Tarjeta>
        </div>

        <div className="flex flex-col gap-gutter-md lg:col-span-4">
          <TarjetaOrden datos={datos} />
          <Tarjeta titulo={datos.insumos.titulo} accion="Disponibilidad">
            <ul className="divide-y divide-outline-variant">
              {datos.insumos.filas.map((i) => {
                const tono = i.disponible ? 'exito' : 'error';
                return (
                  <li key={i.nombre} className="flex items-center justify-between gap-gutter-sm py-gutter-xs">
                    <span className="text-body-sm text-on-surface">{i.nombre}</span>
                    <span className={`inline-flex items-center gap-gutter-xs ${TEXTO_TONO[tono]}`}>
                      <span className={`h-2.5 w-2.5 rounded-full ${PUNTO_TONO[tono]}`} aria-hidden="true" />
                      <span className="font-label text-label-md tabular-nums">{i.disponible ?? 'Sin stock'}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Tarjeta>
          <Tarjeta titulo="Notas y relevo de turno" accion="Ver todo">
            <p className="rounded-sm bg-surface-container-low p-gutter-sm text-body-sm text-on-surface-variant">“{datos.nota}”</p>
          </Tarjeta>
        </div>
      </div>
    </div>
  );
}

function ResumenEntidad({ datos }: { datos: DetalleEntidad }) {
  return (
    <section className="grid grid-cols-1 items-center gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md lg:grid-cols-12">
      <div className="flex items-center gap-gutter-md lg:col-span-5">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm bg-primary-tint text-primary sm:h-20 sm:w-20">
          <Icono nombre={datos.icono} tamano={36} />
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-body-sm text-on-surface-variant">{datos.categoria}</span>
          <h1 className="font-headline text-display-lg-mobile text-on-surface sm:text-headline-lg">{datos.titulo}</h1>
          <span className="font-mono text-mono-sm text-on-surface-variant">{datos.codigo}</span>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-gutter-xs border-y border-outline-variant py-gutter-sm lg:col-span-4 lg:grid-cols-1 lg:border-x lg:border-y-0 lg:px-gutter-md lg:py-0">
        {datos.metadatos.map((m) => (
          <div key={m.etiqueta} className="flex flex-col lg:flex-row lg:items-center lg:gap-gutter-md">
            <dt className="shrink-0 text-body-sm text-on-surface-variant lg:w-20">{m.etiqueta}</dt>
            <dd className="font-label text-label-md tabular-nums text-on-surface">{m.valor}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-gutter-xs lg:col-span-3">
        <div className={`inline-flex items-center gap-gutter-xs self-start rounded-sm px-gutter-sm py-1 font-label text-label-lg ${FONDO_TONO[datos.estado.tono]}`}>
          <span className={`h-2.5 w-2.5 rounded-full ${PUNTO_TONO[datos.estado.tono]}`} aria-hidden="true" />
          {datos.estado.texto}
        </div>
        {datos.indicadores.map((i) => (
          <div key={i.etiqueta} className="flex items-center justify-between gap-gutter-sm">
            <span className="text-body-sm text-on-surface-variant">{i.etiqueta}</span>
            <Insignia tono={i.insignia ?? 'info'} forma="etiqueta">
              {i.valor}
            </Insignia>
          </div>
        ))}
      </div>
    </section>
  );
}

function TarjetaEstadoActual({ datos }: { datos: DetalleEntidad }) {
  const { estadoActual: e } = datos;
  return (
    <Tarjeta titulo="Estado actual">
      <div className="flex items-center gap-gutter-sm border-b border-outline-variant py-gutter-xs">
        <span className={`h-4 w-4 shrink-0 rounded-full ${PUNTO_TONO[e.tono]}`} aria-hidden="true" />
        <div className="flex flex-col">
          <span className={`font-label text-label-lg ${TEXTO_TONO[e.tono]}`}>{e.texto}</span>
          <span className="text-body-sm text-on-surface-variant">{e.detalle}</span>
        </div>
      </div>
      <dl className="flex flex-col gap-gutter-xs pt-gutter-xs">
        {e.metricas.map((m) => (
          <div key={m.etiqueta} className="flex items-center justify-between gap-gutter-sm">
            <dt className="text-body-sm text-on-surface-variant">{m.etiqueta}</dt>
            <dd className="font-label text-label-md tabular-nums text-on-surface">{m.valor}</dd>
          </div>
        ))}
      </dl>
    </Tarjeta>
  );
}

function TarjetaAlerta({ datos }: { datos: DetalleEntidad }) {
  const { alerta } = datos;
  return (
    <article className="flex flex-col gap-gutter-xs rounded-md border border-outline-variant bg-warning-container/45 p-gutter-md" role="note">
      <div className="flex items-center gap-gutter-xs text-on-warning-container">
        <Icono nombre="warning" tamano={18} />
        <span className="font-label text-label-md">{alerta.etiqueta}</span>
      </div>
      <h2 className="text-title-md text-error">{alerta.titulo}</h2>
      <p className="text-body-sm text-error">{alerta.ocurrencias}</p>
      <p className="pt-gutter-xs text-body-sm text-on-surface-variant">{alerta.recomendacion}</p>
    </article>
  );
}

function TarjetaOrden({ datos }: { datos: DetalleEntidad }) {
  const { orden } = datos;
  const [lista, setLista] = useState(orden.lista);
  const hechos = lista.filter((l) => l.hecho).length;

  return (
    <Tarjeta titulo={orden.titulo} insignia={orden.estado}>
      <div className="flex items-baseline justify-between gap-gutter-sm">
        <span className="font-headline text-title-lg tabular-nums text-on-surface">{orden.codigo}</span>
        <span className="text-body-sm tabular-nums text-on-surface-variant">{orden.fecha}</span>
      </div>
      <p className="text-body-sm text-on-surface-variant">{orden.descripcion}</p>
      <fieldset className="flex flex-col border-t border-outline-variant pt-gutter-xs">
        <legend className="sr-only">Lista de verificación</legend>
        <span className="font-label text-label-md text-primary">
          Lista de verificación ({hechos} / {lista.length})
        </span>
        {lista.map((item, i) => (
          <label key={item.texto} className="flex min-h-11 cursor-pointer items-center gap-gutter-sm">
            <input
              type="checkbox"
              checked={item.hecho}
              onChange={() => setLista((l) => l.map((x, j) => (j === i ? { ...x, hecho: !x.hecho } : x)))}
              className="foco h-5 w-5 rounded-xs border-outline-variant bg-surface-container-lowest text-primary focus:ring-primary"
            />
            <span className="text-body-sm text-on-surface">{item.texto}</span>
          </label>
        ))}
      </fieldset>
    </Tarjeta>
  );
}

function ListaDatos({ filas }: { filas: ParDato[] }) {
  return (
    <dl className="divide-y divide-outline-variant">
      {filas.map((f) => (
        <div key={f.etiqueta} className="flex items-center justify-between gap-gutter-sm py-gutter-xs">
          <dt className="text-body-sm text-on-surface-variant">{f.etiqueta}</dt>
          <dd className={f.mono ? 'font-mono text-mono-sm text-on-surface' : 'text-body-sm text-on-surface'}>
            {f.insignia ? (
              <Insignia tono={f.insignia} forma="etiqueta">
                {f.valor}
              </Insignia>
            ) : (
              f.valor
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

interface TarjetaProps {
  titulo: string;
  accion?: string;
  insignia?: string;
  children: ReactNode;
}

function Tarjeta({ titulo, accion, insignia, children }: TarjetaProps) {
  return (
    <article className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm">
        <h2 className="text-title-md text-on-surface">{titulo}</h2>
        {accion && (
          <button type="button" className="foco min-h-11 font-label text-label-md text-primary hover:underline">
            {accion}
          </button>
        )}
        {insignia && (
          <Insignia tono="info" forma="etiqueta">
            {insignia}
          </Insignia>
        )}
      </div>
      {children}
    </article>
  );
}
