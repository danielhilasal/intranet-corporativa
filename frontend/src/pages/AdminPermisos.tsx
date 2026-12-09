import { useState, type FormEvent } from 'react';
import { Boton } from '../components/Boton';
import { CampoBusqueda } from '../components/CampoBusqueda';
import { Icono } from '../components/Icono';
import { Insignia } from '../components/Insignia';
import { CATALOGO_PERMISOS, COLABORADORES, EMPRESAS } from '../data/demo';
import type { CodigoEmpresa, ColaboradorPermisos, DepartamentoPermisos, NivelPermiso } from '../types';

const AREAS_NUEVO_DEPTO = ['Producción', 'Comercial y Logística', 'Administración'];
const OPCIONES_NIVEL: { valor: NivelPermiso; texto: string }[] = [
  { valor: 'total', texto: 'Acceso total' },
  { valor: 'lectura', texto: 'Solo lectura' },
  { valor: 'ninguno', texto: 'Denegar acceso' },
];

/**
 * Pantalla Stitch "Administrador de Permisos": colaboradores (izquierda) y
 * permisos jerárquicos Empresa → Departamento → Módulo (derecha).
 * PENDIENTE: el backend aún no tiene empresas ni permisos por módulo; los cambios son locales.
 */
export function AdminPermisos() {
  const [colaboradores, setColaboradores] = useState(COLABORADORES);
  const [seleccionadoId, setSeleccionadoId] = useState(COLABORADORES[0]?.id ?? '');
  const [busqueda, setBusqueda] = useState('');
  const [empresaActiva, setEmpresaActiva] = useState<CodigoEmpresa>('TSA');
  const [catalogo, setCatalogo] = useState(CATALOGO_PERMISOS);
  const [expandidos, setExpandidos] = useState<Set<string>>(() => new Set(['TSA-Hilados', 'TSA-Control de Calidad', 'EXP-Embarques']));
  const [formDeptoAbierto, setFormDeptoAbierto] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const seleccionado = colaboradores.find((c) => c.id === seleccionadoId);
  const termino = busqueda.trim().toLowerCase();
  const filtrados = colaboradores.filter((c) => !termino || `${c.nombre} ${c.codigo}`.toLowerCase().includes(termino));
  const departamentos = catalogo[empresaActiva];
  const empresa = EMPRESAS.find((e) => e.codigo === empresaActiva);

  const seleccionar = (c: ColaboradorPermisos) => {
    setSeleccionadoId(c.id);
    setEmpresaActiva(!c.empresas.TSA && c.empresas.EXP ? 'EXP' : 'TSA');
  };

  const alternarEmpresaColaborador = (codigo: CodigoEmpresa) => {
    setColaboradores((lista) =>
      lista.map((c) => (c.id === seleccionadoId ? { ...c, empresas: { ...c.empresas, [codigo]: !c.empresas[codigo] } } : c)),
    );
  };

  const actualizarDepartamento = (indice: number, cambio: (d: DepartamentoPermisos) => DepartamentoPermisos) => {
    setCatalogo((cat) => ({ ...cat, [empresaActiva]: cat[empresaActiva].map((d, i) => (i === indice ? cambio(d) : d)) }));
  };

  const alternarExpandido = (clave: string, forzar?: boolean) => {
    setExpandidos((s) => {
      const nuevo = new Set(s);
      if (forzar ?? !nuevo.has(clave)) nuevo.add(clave);
      else nuevo.delete(clave);
      return nuevo;
    });
  };

  const crearDepartamento = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const nombre = String(datos.get('nombre') ?? '').trim();
    if (!nombre) return;
    const area = String(datos.get('area') ?? AREAS_NUEVO_DEPTO[0]);
    setCatalogo((cat) => ({
      ...cat,
      [empresaActiva]: [{ nombre, area, habilitado: true, modulos: [{ nombre: 'Panel General', nivel: 'total' }] }, ...cat[empresaActiva]],
    }));
    alternarExpandido(`${empresaActiva}-${nombre}`, true);
    setFormDeptoAbierto(false);
    setAviso(`Departamento «${nombre}» creado.`);
  };

  const agregarModulo = (e: FormEvent<HTMLFormElement>, indice: number) => {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    const nombre = String(datos.get('modulo') ?? '').trim();
    if (!nombre) return;
    const nivel = String(datos.get('nivel') ?? 'total') as NivelPermiso;
    actualizarDepartamento(indice, (d) => ({ ...d, modulos: [...d.modulos, { nombre, nivel }] }));
    formulario.reset();
    setAviso(`Módulo «${nombre}» agregado a ${departamentos[indice]?.nombre ?? ''}.`);
  };

  return (
    <>
      <section className="flex flex-col justify-between gap-gutter-md md:flex-row md:items-center">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-display-lg-mobile text-on-surface sm:text-headline-lg">Gestión de accesos y permisos</h1>
          <p className="text-body-md text-on-surface-variant">
            Asigna qué empresas ({EMPRESAS.map((e) => e.nombre).join(' / ')}) y qué módulos departamentales puede usar cada colaborador.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-gutter-sm">
          <Boton variante="secundario" icono="person_add" onClick={() => setAviso('El alta de colaboradores se conectará al módulo users del backend.')}>
            Nuevo usuario
          </Boton>
          <Boton icono="save" onClick={() => setAviso(`Permisos de ${seleccionado?.nombre ?? ''} listos. Modo demo: aún no se guardan en el servidor.`)}>
            Guardar permisos
          </Boton>
        </div>
      </section>

      {aviso && (
        <div className="flex items-center justify-between gap-gutter-sm rounded-sm border border-outline-variant bg-success-container px-gutter-md py-gutter-xs text-on-success-container" role="status">
          <div className="flex items-center gap-gutter-sm">
            <Icono nombre="check_circle" />
            <span className="text-body-md">{aviso}</span>
          </div>
          <button type="button" onClick={() => setAviso(null)} className="foco min-h-11 px-gutter-xs font-label text-label-md hover:underline">
            Cerrar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
        {/* Colaboradores: tarjetas apiladas en móvil, tabla desde 768px (CLAUDE.md §3.2) */}
        <section className="flex flex-col gap-gutter-md rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md lg:col-span-5">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-lg text-on-surface">Colaboradores</h2>
            <span className="font-label text-label-md tabular-nums text-on-surface-variant">{colaboradores.length} usuarios</span>
          </div>
          <CampoBusqueda etiqueta="Buscar colaborador" placeholder="Buscar por nombre o código…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />

          <ul className="flex flex-col gap-gutter-sm md:hidden">
            {filtrados.map((c) => {
              const activo = c.id === seleccionadoId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => seleccionar(c)}
                    aria-pressed={activo}
                    className={`foco flex min-h-11 w-full items-center justify-between gap-gutter-sm rounded-sm border p-gutter-sm text-left ${
                      activo ? 'border-primary bg-primary-tint/50' : 'border-outline-variant hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="flex flex-col">
                      <span className={`text-title-md ${activo ? 'text-primary' : 'text-on-surface'}`}>{c.nombre}</span>
                      <span className="font-mono text-mono-sm text-on-surface-variant">{c.codigo}</span>
                      <span className="text-body-sm text-on-surface-variant">{resumenEmpresas(c)}</span>
                    </span>
                    <span className="font-label text-label-md tabular-nums text-on-surface-variant">
                      {c.modulosActivos} / {c.modulosTotales}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead className="border-y border-outline-variant bg-surface-container-low">
                <tr>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface-variant">Usuario</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface-variant">Empresas</th>
                  <th scope="col" className="px-gutter-sm py-gutter-xs text-right font-label text-label-md text-on-surface-variant">Módulos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filtrados.map((c) => {
                  const activo = c.id === seleccionadoId;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => seleccionar(c)}
                      className={`cursor-pointer transition-colors duration-state-change ${activo ? 'bg-primary-tint/50' : 'hover:bg-surface-container-low'}`}
                    >
                      <td className="px-gutter-sm py-gutter-sm">
                        {/* Botón dentro de la fila: permite seleccionar con teclado o control remoto */}
                        <button type="button" onClick={() => seleccionar(c)} aria-pressed={activo} className="foco flex min-h-11 flex-col items-start rounded-xs text-left">
                          <span className={`text-title-md ${activo ? 'text-primary' : 'text-on-surface'}`}>{c.nombre}</span>
                          <span className="font-mono text-mono-sm text-on-surface-variant">{c.codigo}</span>
                        </button>
                      </td>
                      <td className="px-gutter-sm py-gutter-sm text-body-sm text-on-surface-variant">{resumenEmpresas(c)}</td>
                      <td className={`px-gutter-sm py-gutter-sm text-right font-label text-label-md tabular-nums ${activo ? 'text-primary' : 'text-on-surface-variant'}`}>
                        {c.modulosActivos} / {c.modulosTotales}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtrados.length === 0 && <p className="text-body-sm text-on-surface-variant">Sin coincidencias para «{busqueda}».</p>}
        </section>

        {seleccionado && (
          <section className="flex flex-col gap-gutter-lg rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md sm:p-gutter-lg lg:col-span-7">
            <header className="flex flex-col justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-md sm:flex-row sm:items-center">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <h2 className="font-headline text-headline-md text-on-surface">{seleccionado.nombre}</h2>
                  <span className="rounded-xs bg-surface-container-low px-gutter-sm py-gutter-xs font-mono text-mono-sm text-on-surface-variant">{seleccionado.codigo}</span>
                </div>
                <p className="text-body-sm text-on-surface-variant">{seleccionado.cargo}</p>
              </div>
              <span className="self-start sm:self-auto">
                <Insignia tono="exito" punto>
                  Usuario activo
                </Insignia>
              </span>
            </header>

            {/* Paso 1: Empresa */}
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <h3 className="text-title-md text-on-surface">1. Empresa autorizada</h3>
                <span className="text-body-sm text-on-surface-variant">Habilita el ingreso y selecciona la empresa a configurar</span>
              </div>
              <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
                {EMPRESAS.map((emp) => {
                  const activa = emp.codigo === empresaActiva;
                  return (
                    <div
                      key={emp.codigo}
                      className={`flex items-start justify-between gap-gutter-sm rounded-sm p-gutter-md transition-colors duration-state-change ${
                        activa ? 'border-2 border-primary bg-primary-tint/50' : 'border border-outline-variant bg-surface-container-low hover:border-primary'
                      }`}
                    >
                      <button type="button" onClick={() => setEmpresaActiva(emp.codigo)} aria-pressed={activa} className="foco flex min-h-11 flex-1 flex-col gap-gutter-xs rounded-xs text-left">
                        <span className={`font-label text-label-lg ${activa ? 'text-primary' : 'text-on-surface'}`}>{emp.nombre}</span>
                        <span className="text-body-sm text-on-surface-variant">{activa ? 'Configurando' : 'Clic para configurar'}</span>
                      </button>
                      <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center">
                        <input
                          type="checkbox"
                          checked={seleccionado.empresas[emp.codigo]}
                          onChange={() => alternarEmpresaColaborador(emp.codigo)}
                          aria-label={`Habilitar ${emp.nombre}`}
                          className="foco h-5 w-5 rounded-xs border-outline-variant bg-surface-container-lowest text-primary focus:ring-primary"
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pasos 2 y 3: Departamentos y Módulos */}
            <div className="flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div>
                  <h3 className="text-title-md text-on-surface">2. Departamentos y 3. Módulos</h3>
                  <p className="text-body-sm text-on-surface-variant">Configurando permisos para {empresa?.nombre}</p>
                </div>
                <Boton variante="contorno" icono="add" onClick={() => setFormDeptoAbierto((v) => !v)} aria-expanded={formDeptoAbierto}>
                  Nuevo departamento
                </Boton>
              </div>

              {formDeptoAbierto && (
                <form onSubmit={crearDepartamento} className="grid grid-cols-1 items-end gap-gutter-sm rounded-sm border border-outline-variant bg-surface-container-low p-gutter-md sm:grid-cols-12">
                  <label className="flex flex-col gap-gutter-xs sm:col-span-5">
                    <span className="font-label text-label-md text-on-surface">Nombre del departamento</span>
                    <input name="nombre" type="text" required placeholder="Ej. Laboratorio Textil" className="campo" />
                  </label>
                  <label className="flex flex-col gap-gutter-xs sm:col-span-4">
                    <span className="font-label text-label-md text-on-surface">Macro-área</span>
                    <select name="area" className="campo">
                      {AREAS_NUEVO_DEPTO.map((a) => (
                        <option key={a}>{a}</option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-center gap-gutter-xs sm:col-span-3">
                    <Boton type="submit" anchoCompleto>
                      Crear
                    </Boton>
                    <Boton variante="contorno" onClick={() => setFormDeptoAbierto(false)}>
                      Cancelar
                    </Boton>
                  </div>
                </form>
              )}

              <div className="flex flex-col gap-gutter-sm">
                {departamentos.map((d, i) => (
                  <BloqueDepartamento
                    key={`${empresaActiva}-${d.nombre}`}
                    departamento={d}
                    expandido={expandidos.has(`${empresaActiva}-${d.nombre}`)}
                    alExpandir={() => alternarExpandido(`${empresaActiva}-${d.nombre}`)}
                    alAlternarAcceso={() => {
                      actualizarDepartamento(i, (x) => ({ ...x, habilitado: !x.habilitado }));
                      if (!d.habilitado) alternarExpandido(`${empresaActiva}-${d.nombre}`, true);
                    }}
                    alCambiarNivel={(m, nivel) =>
                      actualizarDepartamento(i, (x) => ({ ...x, modulos: x.modulos.map((mod, j) => (j === m ? { ...mod, nivel } : mod)) }))
                    }
                    alAgregarModulo={(e) => agregarModulo(e, i)}
                  />
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </>
  );
}

function resumenEmpresas(c: ColaboradorPermisos): string {
  if (c.empresas.TSA && c.empresas.EXP) return 'TSA + Exportadora';
  if (c.empresas.TSA) return 'Textiles San Andrés';
  if (c.empresas.EXP) return 'Exportadora TSA';
  return 'Sin empresa';
}

interface BloqueDepartamentoProps {
  departamento: DepartamentoPermisos;
  expandido: boolean;
  alExpandir: () => void;
  alAlternarAcceso: () => void;
  alCambiarNivel: (indiceModulo: number, nivel: NivelPermiso) => void;
  alAgregarModulo: (e: FormEvent<HTMLFormElement>) => void;
}

function BloqueDepartamento({ departamento: d, expandido, alExpandir, alAlternarAcceso, alCambiarNivel, alAgregarModulo }: BloqueDepartamentoProps) {
  const visibles = d.modulos.filter((m) => m.nivel !== 'ninguno').length;

  return (
    <div className="overflow-hidden rounded-sm border border-outline-variant bg-surface-container-lowest">
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm bg-surface-container-low px-gutter-md py-gutter-xs">
        <button type="button" onClick={alExpandir} aria-expanded={expandido} className="foco flex min-h-11 items-center gap-gutter-xs rounded-xs text-left">
          <span className={`text-title-md ${d.habilitado ? 'text-on-surface' : 'text-on-surface-variant'}`}>{d.nombre}</span>
          <span className="text-body-sm text-on-surface-variant">· {d.area}</span>
        </button>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {d.habilitado ? (
            <span className="font-label text-label-md tabular-nums text-primary">
              {visibles} de {d.modulos.length} visibles
            </span>
          ) : (
            <Insignia tono="error">
              <Icono nombre="visibility_off" tamano={14} />
              Acceso denegado (oculto)
            </Insignia>
          )}
          <Boton variante={d.habilitado ? 'peligro' : 'primario'} onClick={alAlternarAcceso}>
            {d.habilitado ? 'Denegar acceso' : 'Permitir acceso'}
          </Boton>
          <button
            type="button"
            onClick={alExpandir}
            aria-label={`${expandido ? 'Contraer' : 'Expandir'} módulos de ${d.nombre}`}
            className="foco inline-flex h-11 w-11 items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <Icono nombre={expandido ? 'expand_less' : 'expand_more'} />
          </button>
        </div>
      </div>

      {expandido && (
        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant p-gutter-md">
          <ul className="divide-y divide-outline-variant">
            {d.modulos.map((m, j) => {
              const denegado = !d.habilitado || m.nivel === 'ninguno';
              return (
                <li key={m.nombre} className="flex flex-wrap items-center justify-between gap-gutter-sm py-gutter-xs">
                  <div className="flex items-center gap-gutter-sm">
                    <span className={`text-body-md ${denegado ? 'text-on-surface-variant line-through' : 'text-on-surface'}`}>{m.nombre}</span>
                    {denegado && <span className="text-body-sm text-error">Oculto al usuario</span>}
                  </div>
                  <select
                    value={m.nivel}
                    disabled={!d.habilitado}
                    onChange={(e) => alCambiarNivel(j, e.target.value as NivelPermiso)}
                    aria-label={`Permiso para módulo ${m.nombre}`}
                    className={`campo w-auto py-1 font-label text-label-md disabled:opacity-50 ${m.nivel === 'ninguno' ? 'border-error text-error' : ''}`}
                  >
                    {OPCIONES_NIVEL.map((o) => (
                      <option key={o.valor} value={o.valor}>
                        {o.texto}
                      </option>
                    ))}
                  </select>
                </li>
              );
            })}
          </ul>

          <form onSubmit={alAgregarModulo} className="flex flex-col items-stretch gap-gutter-xs border-t border-outline-variant pt-gutter-sm sm:flex-row sm:items-center">
            <input
              name="modulo"
              type="text"
              required
              placeholder={`Agregar nuevo módulo en ${d.nombre}…`}
              aria-label={`Nombre del nuevo módulo en ${d.nombre}`}
              className="campo flex-1 bg-surface-container-low text-body-sm"
            />
            <select name="nivel" aria-label="Nivel inicial del nuevo módulo" className="campo w-auto bg-surface-container-low font-label text-label-md">
              {OPCIONES_NIVEL.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
            </select>
            <Boton type="submit" variante="secundario" icono="add">
              Agregar módulo
            </Boton>
          </form>
        </div>
      )}
    </div>
  );
}
