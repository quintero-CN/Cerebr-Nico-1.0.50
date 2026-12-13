// Diagnóstico previo sin abrir servicios ni modificar datos.
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.resolve(__dirname, '..');
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 12)) {
  console.error('[dist] Node incompatible: ' + process.version + '. Usa Node 22.12.0 o superior (recomendado: Node 22 LTS).');
  process.exit(1);
}
const necesarios = ['node_modules/vite/package.json', 'node_modules/esbuild/package.json', 'node_modules/electron-builder/cli.js', 'node_modules/electron/install.js', 'vendor/hindsight-agent-sdk/package.json'];
const faltan = necesarios.filter(p => !fs.existsSync(path.join(raiz,p)));
if (faltan.length) {
  console.error('[dist] Faltan dependencias: ' + faltan.join(', ') + '. Ejecuta npm ci --include=dev.');
  process.exit(1);
}
// R11: verificar/descargar Electron ANTES de build y archivado de memoria.
if (process.platform === 'win32') {
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, [path.join(raiz, 'scripts', 'electron-bin.mjs')], {cwd:raiz,stdio:'inherit',env:process.env});
  if (r.error || r.status !== 0) {
    console.error('[dist] Electron no quedó listo. No se ejecutó el build ni el archivado de memoria.' + (r.error ? ' ' + r.error.message : ''));
    process.exit(1);
  }
}
console.log('[dist] Preflight OK: Node ' + process.version + ', plataforma ' + process.platform + ', dependencias presentes.');
console.log('[dist] Etapas siguientes: Python, build, archivado de memoria, SDK, secretos, artefactos y empaquetador Windows.');
