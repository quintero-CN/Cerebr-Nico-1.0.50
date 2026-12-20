import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import express from 'express';
import JSZip from 'jszip';
import {registrarCarpetaProyecto,leerRutaVinculada} from '../server/routers/carpetaProyecto';
import {adoptarRutaExistente,leerRegistro,olvidarRegistro} from '../server/proyectoRegistro';
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
// Las nuevas autorizaciones del puente se guardan con barras POSIX, también en Windows.
// Comparación exacta: no autoriza padres, hermanos ni rutas por coincidencia de prefijo.
const tieneRaizPuente=(raices:string[],ruta:string)=>raices.includes(ruta.replace(/\\/g,'/'));

for(const persistir of ['0','1']) test('selector humano abre fuentes IDE sin copiar; persistencia='+persistir,async()=>{
 const persistenciaAnterior=process.env.CN_PERSISTIR_RUTAS;process.env.CN_PERSISTIR_RUTAS=persistir;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fuentes-r30 '));
 const datos=path.join(tmp,'datos'),ide=path.join(tmp,'IDE con espacios'),fuentes=path.join(ide,'server'),externa=path.join(tmp,'proyecto externo');
 for(const p of [datos,ide,fuentes,externa])fs.mkdirSync(p,{recursive:true});
 const configuracion={binarios:['node','git'],agente_pc_activo:true,raices_extra:[externa],clavePersonal:'NO-MODIFICAR'};
 fs.writeFileSync(path.join(ide,'puente-permitidos.json'),JSON.stringify(configuracion));
 fs.writeFileSync(path.join(ide,'server.ts'),'// FUENTE ORIGINAL\n');
 fs.writeFileSync(path.join(fuentes,'conservar.ts'),'export const original = 1;\n');
 fs.writeFileSync(path.join(externa,'index.html'),'OBRA PREVIA');
 const deps={raizDatos:datos,instalacion:ide};
 assert.equal(adoptarRutaExistente(deps,externa).ok,true);
 const antes=leerRegistro(deps,true).abierto?.ruta;
 // La vía automática no obtiene autorización por el arreglo del selector.
 assert.equal(adoptarRutaExistente(deps,ide).ok,false);
 assert.equal(leerRegistro(deps,true).abierto?.ruta,antes);
 const app=express();app.use(express.json());
 registrarCarpetaProyecto(app,{proyectoRoot:datos,raizApp:ide,adoptar:ruta=>adoptarRutaExistente(deps,ruta,true)});
 const server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));
 const base='http://127.0.0.1:'+(server.address() as any).port;
 const post=async(ruta:string)=>{const res=await fetch(base+'/api/carpeta/vincular',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ruta})});return {status:res.status,data:await res.json() as any};};
 try{
  const seleccion=await post(ide);assert.equal(seleccion.status,200,seleccion.data.error);assert.equal(seleccion.data.ok,true);
  assert.equal(leerRegistro(deps,true).abierto?.ruta,ide.replace(/\\/g,'/'));assert.equal(leerRutaVinculada(datos),ide);
  assert.equal(fs.readFileSync(path.join(ide,'server.ts'),'utf8'),'// FUENTE ORIGINAL\n');assert(!fs.existsSync(path.join(ide,'index.html')));
  const permisos=JSON.parse(fs.readFileSync(path.join(ide,'puente-permitidos.json'),'utf8'));
  assert.equal(permisos.clavePersonal,configuracion.clavePersonal);assert.deepEqual(permisos.binarios,configuracion.binarios);assert(permisos.raices_extra.includes(externa));assert(tieneRaizPuente(permisos.raices_extra,ide));assert(!tieneRaizPuente(permisos.raices_extra,tmp));
  assert.equal(fs.readFileSync(path.join(externa,'index.html'),'utf8'),'OBRA PREVIA');assert(leerRegistro(deps,true).proyectos.some(p=>p.ruta===externa.replace(/\\/g,'/')));
  const sub=await post(fuentes);assert.equal(sub.status,200,sub.data.error);assert.equal(leerRutaVinculada(datos),fuentes);assert.deepEqual(fs.readdirSync(fuentes),['conservar.ts']);
  const registro=JSON.stringify(leerRegistro(deps,true));
  assert.equal(fs.existsSync(path.join(datos,'.cerebro-db','proyecto-abierto.json')),persistir==='1');
  const estado=leerRutaVinculada(datos);
  const permisoPrevio=fs.readFileSync(path.join(ide,'puente-permitidos.json'),'utf8');
  for(const ruta of [tmp,datos,path.parse(tmp).root,os.homedir(),path.join(tmp,'inexistente'),path.join(ide,'server.ts')]){
   const rechazo=await post(ruta);assert(rechazo.status>=400,JSON.stringify(rechazo));
   assert.equal(JSON.stringify(leerRegistro(deps,true)),registro);assert.equal(leerRutaVinculada(datos),estado);assert.equal(fs.readFileSync(path.join(ide,'puente-permitidos.json'),'utf8'),permisoPrevio);
  }
  // La ruta canónica también pasa el veto: un enlace no autoriza HOME ni un padre.
  for(const [nombre,destino] of [['alias-home',os.homedir()],['alias-padre',tmp]]){
   const alias=path.join(tmp,nombre);fs.symlinkSync(destino,alias,process.platform==='win32'?'junction':'dir');assert((await post(alias)).status>=400);if(process.platform==='win32')fs.rmdirSync(alias);else fs.unlinkSync(alias);assert(fs.statSync(destino).isDirectory());
  }
  const zip=new JSZip();zip.file('obra.txt','ZIP CONSERVADO');
  const resZip=await fetch(base+'/api/carpeta/vincular-zip',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({nombre:'obra.zip',base64:await zip.generateAsync({type:'base64'})})});const result:any=await resZip.json();assert.equal(resZip.status,200,result.error);assert.equal(fs.readFileSync(path.join(result.vinculada.ruta,'obra.txt'),'utf8'),'ZIP CONSERVADO');
  const actual:any=await(await fetch(base+'/api/carpeta/estado')).json();assert.equal(actual.ok,true);
 }finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));fs.rmSync(tmp,{recursive:true,force:true});olvidarRegistro();if(persistenciaAnterior===undefined)delete process.env.CN_PERSISTIR_RUTAS;else process.env.CN_PERSISTIR_RUTAS=persistenciaAnterior;}
});

test('permisos nuevos del puente: barras Windows y POSIX sin ampliar la autorización',()=>{
 const ideWin=String.raw`C:\Users\BirdBox\Downloads\IDE con espacios`;
 const externaWin=String.raw`D:\proyecto externo`;
 const permisos=[externaWin,ideWin.replace(/\\/g,'/')];
 // Reproduce la comparación anterior que fallaba sólo en Windows.
 assert.equal(permisos.includes(ideWin),false);
 assert(tieneRaizPuente(permisos,ideWin));
 assert(tieneRaizPuente(permisos,ideWin.replace(/\\/g,'/')));
 assert(permisos.includes(externaWin)); // La entrada previa no se reescribe.
 for(const noAutorizada of [String.raw`C:\Users\BirdBox\Downloads`,ideWin+'-hermana',ideWin+String.raw`\server`,'C:\\',String.raw`C:\Users\BirdBox`]){
  assert.equal(tieneRaizPuente(permisos,noAutorizada),false,noAutorizada);
 }
 assert(tieneRaizPuente(['/tmp/IDE con espacios'],'/tmp/IDE con espacios'));
 assert(!tieneRaizPuente(['/tmp/IDE con espacios'],'/tmp'));
});

test('cableado de producción habilita sólo selección existente y suite está en el ritual',()=>{
 const servidor=fs.readFileSync(path.join(raiz,'server.ts'),'utf8');
 assert(servidor.includes('adoptar: ruta => adoptarRutaExistente(DEPS_REGISTRO,ruta,true)'));
 const ritual=fs.readFileSync(path.join(raiz,'scripts/validar.mjs'),'utf8');assert(ritual.includes('tests/fuentesIdeR30.test.ts'));
});
