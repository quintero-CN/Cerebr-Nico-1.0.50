const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
/** Prueba ejecución real, no el alias de Microsoft Store ni solo --version. */
function detectarPython(raiz, ejecutar = spawnSync, plataforma = process.platform) {
 const local = path.join(raiz, 'runtime', 'python-embed', 'python.exe');
 const candidatos = plataforma === 'win32' ? [...(fs.existsSync(local) ? [{comando:local,args:[]}] : []),{comando:'py',args:['-3']},{comando:'python',args:[]},{comando:'python3',args:[]}] : [{comando:'python3',args:[]},{comando:'python',args:[]}];
 const errores = [];
 for (const c of candidatos) {
  const r = ejecutar(c.comando,[...c.args,'-c','import sys; print("CN_PYTHON_OK" if sys.version_info >= (3,8) else "CN_PYTHON_ANTIGUO")'],{encoding:'utf8',timeout:60000,windowsHide:true});
  if(r.status === 0 && String(r.stdout).trim() === 'CN_PYTHON_OK') return {...c,errores};
  errores.push(c.comando + ': ' + (r.error?.code === 'ETIMEDOUT' ? 'ejecución sin completar en 60000 ms (no demuestra intérprete ausente)' : (r.error?.message || String(r.stderr || r.stdout || 'salida ' + r.status).trim())));
 }
 return {comando:null,args:[],errores};
}
module.exports = {detectarPython};
