// Regenera src/assets/fonts/material-symbols-outlined.woff2 con SOLO los íconos usados en src/.
// Uso (desde frontend/, requiere internet hacia fonts.googleapis.com): npm run iconos
// Detecta nombres en props `nombre=`/`icono=` y en propiedades `icono: '...'` de los datos.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'src';
const DESTINO = 'src/assets/fonts/material-symbols-outlined.woff2';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function archivos(dir) {
  return readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    return statSync(ruta).isDirectory() ? archivos(ruta) : /\.(tsx?|jsx?)$/.test(n) ? [ruta] : [];
  });
}

const nombres = new Set();
for (const archivo of archivos(SRC)) {
  const texto = readFileSync(archivo, 'utf8');
  for (const m of texto.matchAll(/(?:nombre|icono)(?:=|:\s?)("[a-z0-9_]+"|'[a-z0-9_]+'|\{[^}]*\})/g)) {
    for (const n of m[1].matchAll(/['"]([a-z][a-z0-9_]*)['"]/g)) nombres.add(n[1]);
  }
}
const lista = [...nombres].sort(); // Google exige orden alfabético
console.log(`${lista.length} íconos: ${lista.join(', ')}`);

const urlCss =
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0' +
  `&icon_names=${lista.join(',')}&display=block`;
const css = await (await fetch(urlCss, { headers: { 'User-Agent': UA } })).text();
const urlFuente = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1];
if (!urlFuente) throw new Error(`Google Fonts no devolvió una fuente:\n${css}`);

const fuente = Buffer.from(await (await fetch(urlFuente, { headers: { 'User-Agent': UA } })).arrayBuffer());
writeFileSync(DESTINO, fuente);
console.log(`Guardado ${DESTINO} (${(fuente.length / 1024).toFixed(1)} KB)`);
