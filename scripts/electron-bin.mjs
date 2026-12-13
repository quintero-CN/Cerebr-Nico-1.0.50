#!/usr/bin/env node
/** R11: completar Electron antes del build, conservando versión y configuración de red. */
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const RAIZ=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const binario=p=>p==='win32'?'electron.exe':p==='darwin'?'Electron.app/Contents/MacOS/Electron':'electron';
function regularNoVacio(f){try{return fs.statSync(f).isFile()&&fs.statSync(f).size>0;}catch{return false;}}
function versionDe(d){try{return fs.readFileSync(path.join(d,'version'),'utf8').trim().replace(/^v/,'');}catch{return '';}}
export function prepararElectron({raiz=RAIZ,plataforma=process.platform,env=process.env,ejecutar=spawnSync,log=console}={}){
 const paquete=path.join(raiz,'node_modules','electron');
 let version;try{version=JSON.parse(fs.readFileSync(path.join(paquete,'package.json'),'utf8')).version;}catch{throw new Error('Falta el paquete Electron. Ejecutá npm ci --include=dev antes de empaquetar.');}
 if(typeof version!=='string'||!/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version))throw new Error('Versión de Electron inválida en el paquete instalado.');
 let cfg;try{cfg=JSON.parse(fs.readFileSync(path.join(raiz,'package.json'),'utf8'));}catch{throw new Error('Falta package.json válido del proyecto.');}
 const externo=env.ELECTRON_OVERRIDE_DIST_PATH||cfg.build?.electronDist;
 const dist=externo?path.resolve(raiz,externo):path.join(paquete,'dist');
 const exe=path.join(dist,binario(plataforma));
 const correcto=()=>regularNoVacio(exe)&&versionDe(dist)===version;
 if(externo){
  if(!correcto())throw new Error('El Electron externo no contiene el ejecutable válido y version '+version+'. Corregí el override/distribución; no se descargó ni cambió la selección.');
  log.log('[electron:bin] distribución externa verificada, versión '+version+'.');return {version,externo:true,dist,exe,descargado:false};
 }
 const rutaArchivo=path.join(paquete,'path.txt');
 const fijarRuta=()=>{if(!fs.existsSync(rutaArchivo)||fs.readFileSync(rutaArchivo,'utf8').trim()!==binario(plataforma))fs.writeFileSync(rutaArchivo,binario(plataforma));};
 if(correcto()){fijarRuta();log.log('[electron:bin] binario presente, versión '+version+'.');return {version,externo:false,dist,exe,descargado:false};}
 const instalador=path.join(paquete,'install.js');if(!fs.existsSync(instalador))throw new Error('Falta electron/install.js. Ejecutá npm ci --include=dev.');
 const entorno={...env};delete entorno.ELECTRON_SKIP_BINARY_DOWNLOAD;
 // No cambiar mirror, proxy, certificados ni controles de integridad del instalador oficial.
 log.log('[electron:bin] falta el binario válido; ejecutando el instalador oficial de Electron '+version+' antes del build…');
 const r=ejecutar(process.execPath,[instalador],{cwd:raiz,stdio:'inherit',env:entorno,timeout:600000});
 if(r.error)throw new Error('No se pudo completar Electron: '+r.error.message+'. Revisá red/proxy/antivirus y repetí npm run electron:bin.');
 if(r.status!==0)throw new Error('El instalador de Electron terminó con código '+String(r.status)+'. Revisá el error de red/permisos anterior; no se continúa al build.');
 if(!correcto())throw new Error('El instalador terminó, pero falta el binario o la versión no coincide ('+version+'). Revisá cuarentena/permisos; no se continúa al build.');
 fijarRuta();log.log('[electron:bin] binario y versión verificados: '+version+'.');return {version,externo:false,dist,exe,descargado:true};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{prepararElectron();}catch(e){console.error('[electron:bin] '+e.message);process.exitCode=1;}
}
