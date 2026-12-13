import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {revisarInventarioLimpieza} from './soporteInventarioLimpieza';
test('543 exclusiones intactas en LF y CRLF; sólo se admite bytecode Python regenerable',()=>{
 const texto=fs.readFileSync('MANIFIESTO-LIMPIEZA.md','utf8').replace(/\r\n?/g,'\n');
 const filas=[...texto.matchAll(/^\| `([^`]+)` \| (\d+) \| `([a-f0-9]{64})` \|$/gm)];
 const cache=filas.find(m=>m[1].includes('__pycache__/'))![1];
 const fuente=filas.find(m=>!m[1].includes('__pycache__/'))![1];
 for(const variante of [texto,texto.replace(/\n/g,'\r\n')]){
  assert.deepEqual(revisarInventarioLimpieza(variante,()=>false),{cantidad:543,unicos:543,reintroducidos:[]});
  assert.deepEqual(revisarInventarioLimpieza(variante,p=>p===cache).reintroducidos,[]);
  assert.deepEqual(revisarInventarioLimpieza(variante,p=>p===fuente).reintroducidos,[fuente]);
 }
 const fila=filas[0][0];assert.equal(revisarInventarioLimpieza(texto+'\n'+fila,()=>false).cantidad,544);
 const duplicado=texto.replace(filas[1][0],fila);assert.equal(revisarInventarioLimpieza(duplicado,()=>false).unicos,542);
 // Una fuente .py dentro de __pycache__ NO es caché ni queda exenta.
 const falsa='\n| `scripts/__pycache__/intruso.py` | 3 | `'+ 'a'.repeat(64)+'` |\n';
 assert.deepEqual(revisarInventarioLimpieza(texto+falsa,p=>p.endsWith('intruso.py')).reintroducidos,['scripts/__pycache__/intruso.py']);
});

test('aplicador real registra sin reemplazar censo y resguarda auxiliares sin tocar proyectos',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cn-aplicar-r5-')),root=path.join(tmp,'instalacion');
 const put=(p:string,s:string)=>{const d=path.join(root,p);fs.mkdirSync(path.dirname(d),{recursive:true});fs.writeFileSync(d,s);};
 try{
  put('package.json',JSON.stringify({version:'1.0.50'}));put('server.ts','// base fuente');
  const catalogo='const SUITES = [\n  {id:"sentinela",archivo:"tests/sentinela.test.ts",que:"conservar"},\n];\n';put('scripts/validar.mjs',catalogo);
  for(const n of ['hindsightPresupuesto1050','inventarioLimpieza1050','rojosWindows1050'])put('tests/'+n+'.test.ts','// suite');
  const aux=['CAMBIOS.json','EXPORT-CONTEXTO.md','MANIFIESTO.json','PARCHE-PC1050-L2-COLA-R1/EVIDENCIA/build-ui.log','PARCHE-PC1050-L2-ROJOS-R2/EVIDENCIA/lint.log'];
  for(const x of aux)put(x,'EVIDENCIA '+x);
  put('obra/index.html','OBRA INTACTA');put('.cerebro-db/motor.json','ESTADO INTACTO');
  put('PARCHE-PC1050-L2-COLA-R1/parche.mjs','APLICADOR ANTERIOR INTACTO');
  put('scripts/aplicar-rojos-r5.mjs',fs.readFileSync('scripts/aplicar-rojos-r5.mjs','utf8'));
  const run=(args:string[])=>spawnSync(process.execPath,[path.join(root,'scripts/aplicar-rojos-r5.mjs'),...args],{encoding:'utf8',timeout:15000});
  let r=run([]);assert.equal(r.status,0,r.stderr);assert.equal(fs.readFileSync(path.join(root,'scripts/validar.mjs'),'utf8'),catalogo);assert(aux.every(x=>fs.existsSync(path.join(root,x))));
  r=run(['--aplicar']);assert.equal(r.status,0,r.stderr);
  const nuevo=fs.readFileSync(path.join(root,'scripts/validar.mjs'),'utf8');assert(nuevo.includes('archivo:"tests/sentinela.test.ts"'));
  for(const n of ['hindsightPresupuesto1050','inventarioLimpieza1050','rojosWindows1050'])assert.equal(nuevo.split('archivo:"tests/'+n+'.test.ts"').length,2);
  assert(aux.every(x=>!fs.existsSync(path.join(root,x))));
  const respaldos=fs.readdirSync(tmp).filter(x=>x.startsWith('RESGUARDO-CEREBRONICO-R5-'));assert.equal(respaldos.length,1);
  const respaldo=path.join(tmp,respaldos[0]);for(const x of aux)assert.equal(fs.readFileSync(path.join(respaldo,x),'utf8'),'EVIDENCIA '+x);
  assert.equal(fs.readFileSync(path.join(respaldo,'scripts/validar.mjs'),'utf8'),catalogo);
  for(const [x,t] of [['obra/index.html','OBRA INTACTA'],['.cerebro-db/motor.json','ESTADO INTACTO'],['PARCHE-PC1050-L2-COLA-R1/parche.mjs','APLICADOR ANTERIOR INTACTO']])assert.equal(fs.readFileSync(path.join(root,x),'utf8'),t);
  r=run(['--aplicar']);assert.equal(r.status,0,r.stderr);assert.equal(fs.readdirSync(tmp).filter(x=>x.startsWith('RESGUARDO-CEREBRONICO-R5-')).length,1);assert.equal(fs.readFileSync(path.join(root,'scripts/validar.mjs'),'utf8'),nuevo);
  put('package.json',JSON.stringify({version:'otra'}));r=run(['--aplicar']);assert.notEqual(r.status,0);assert.equal(fs.readFileSync(path.join(root,'scripts/validar.mjs'),'utf8'),nuevo);
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
