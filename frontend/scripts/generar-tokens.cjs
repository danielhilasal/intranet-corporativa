// Uso (desde frontend/): node scripts/generar-tokens.cjs src/styles/tokens.css
// Genera src/styles/tokens.css. Oscuro = paleta oficial de Stitch.
// Claro = valores que Stitch sobrescribe en "light-mode"; los marcados con * los completé yo.
const oscuro = {
  'primary':'#8FB4FF','on-primary':'#002555','primary-container':'#1B3B6F','on-primary-container':'#DCE7FF',
  'primary-tint':'#1C2A45','on-primary-tint':'#C9DBFF','secondary':'#FFB49A','on-secondary':'#541700',
  'secondary-container':'#5C230D','on-secondary-container':'#FFDBCF','tertiary':'#F4BC92','on-tertiary':'#462200',
  'tertiary-container':'#5E3209','on-tertiary-container':'#FFDCC3','success':'#7AD894','on-success':'#003915',
  'success-container':'#0E4D22','on-success-container':'#C6F4D1','warning':'#FFB969','on-warning':'#472700',
  'warning-container':'#633800','on-warning-container':'#FFE4C2','error':'#FFB4AB','on-error':'#690005',
  'error-container':'#8C1216','on-error-container':'#FFDAD6','background':'#0F1218','on-background':'#E6E8F0',
  'surface':'#0F1218','surface-dim':'#0A0C10','surface-bright':'#262B36','surface-container-lowest':'#161A22',
  'surface-container-low':'#1B202A','surface-container':'#212734','surface-container-high':'#282F3E',
  'surface-container-highest':'#303849','on-surface':'#E6E8F0','surface-variant':'#2A3140','on-surface-variant':'#B4B9C7',
  'outline':'#8C93A4','outline-variant':'#343C4E','inverse-surface':'#E6E8F0','inverse-on-surface':'#161A22',
  'marca-fondo':'#E6E8F0',
};
const claro = {
  'primary':'#002555','on-primary':'#FFFFFF','primary-container':'#D6E3FF*','on-primary-container':'#001A41*',
  'primary-tint':'#EDF0FF','on-primary-tint':'#001A41','secondary':'#9C4323*','on-secondary':'#FFFFFF*',
  'secondary-container':'#FFDBCF*','on-secondary-container':'#3A0B00*','tertiary':'#8A5100*','on-tertiary':'#FFFFFF*',
  'tertiary-container':'#FFDCC3*','on-tertiary-container':'#2F1500*','success':'#1E7A3C*','on-success':'#FFFFFF*',
  'success-container':'#D3F2DC','on-success-container':'#073B16','warning':'#8A5300*','on-warning':'#FFFFFF*',
  'warning-container':'#FFE4C2','on-warning-container':'#422200','error':'#BA1A1A*','on-error':'#FFFFFF*',
  'error-container':'#FFDAD6','on-error-container':'#93000A','background':'#FAF9FE','on-background':'#1A1B1F',
  'surface':'#FAF9FE','surface-dim':'#DAD9DE*','surface-bright':'#FAF9FE*','surface-container-lowest':'#FFFFFF',
  'surface-container-low':'#F4F3F8','surface-container':'#EEEDF2','surface-container-high':'#E8E7EC*',
  'surface-container-highest':'#E3E2E7*','on-surface':'#1A1B1F','surface-variant':'#E1E2EC*','on-surface-variant':'#43474F',
  'outline':'#74777F*','outline-variant':'#C4C6D1','inverse-surface':'#2F3036*','inverse-on-surface':'#F1F0F5*',
  'marca-fondo':'#E6E8F0*',
};
const rgb = h => { const x = h.replace('#','').replace('*',''); return [0,2,4].map(i => parseInt(x.slice(i,i+2),16)).join(' '); };
const bloque = (sel, p, marcar) => `${sel} {\n` + Object.entries(p).map(([k,v]) =>
  `  --c-${k}: ${rgb(v)}; /* ${v.replace('*','')}${marcar && v.endsWith('*') ? ' (completado, validar en Stitch)' : ''} */`).join('\n') + '\n}\n';
const css = `/*
 * Tokens de color del sistema de diseño "HILASAL Intranet Corporativa" (Google Stitch,
 * proyecto 16490033421785389258). Formato "R G B" para que Tailwind admita opacidad (bg-primary/50).
 * Modo oscuro por defecto; modo claro con la clase .tema-claro en <html>.
 * Archivo generado: si cambia la paleta en Stitch, regenerar en vez de editar a mano.
 */
${bloque(':root', oscuro, false)}
${bloque('html.tema-claro', claro, true)}`;
require('fs').writeFileSync(process.argv[2], css);
console.log('tokens:', Object.keys(oscuro).length, 'claro:', Object.keys(claro).length);
