import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url);
const {resolverRaizEstableR32}=require('../scripts/raizEstableR32.cjs');
const cfg={formato:1,producto:'CerebroNico',app:'app',datos:'data'};
test('raíz fija sin versión; datos separados de código y overrides contradictorios bloqueados',()=>{
 const base=path.resolve(root,'raiz-con-espacios');const r=resolverRaizEstableR32(cfg,base,{});
 assert.equal(r.app,path.join(base,'app'));assert.equal(r.datos,path.join(base,'data'));
 for(const key of ['PROJECT_DIR','CN_INSTALL_ROOT','CN_PROJECT_DIR','CN_DATA_ROOT','CEREBRONICO_DATOS'])assert.throws(()=>resolverRaizEstableR32(cfg,base,{[key]:path.join(base,'otra')}),/contradictoria/);
 assert.throws(()=>resolverRaizEstableR32({...cfg,app:'../fuera'},base,{}),/inválida/);
 assert.throws(()=>resolverRaizEstableR32(cfg,'relativa',{}),/absoluta/);
});
test('contrato de rutas Windows verificado con su parser real',()=>{
 const module={exports:{} as any};const code=fs.readFileSync(path.join(root,'scripts/raizEstableR32.cjs'),'utf8');
 vm.runInNewContext(code,{require:(n:string)=>{assert.equal(n,'node:path');return path.win32;},module});
 const r=module.exports.resolverRaizEstableR32(cfg,'C:\\Cerebronico',{});
 assert.equal(r.app,'C:\\Cerebronico\\app');assert.equal(r.datos,'C:\\Cerebronico\\data');
 assert.throws(()=>module.exports.resolverRaizEstableR32(cfg,'C:\\Cerebronico',{PROJECT_DIR:'C:\\Users\\usuario\\Downloads'}),/contradictoria/);
});
test('cable real del servidor reconoce marcador desde módulo, no cwd; sin marcador conserva legacy',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'r32-raiz '));
 try{
  const app=path.join(temp,'app');fs.mkdirSync(path.join(app,'scripts'),{recursive:true});fs.mkdirSync(path.join(temp,'data'));fs.copyFileSync(path.join(root,'scripts/raizEstableR32.cjs'),path.join(app,'scripts/raizEstableR32.cjs'));
  const marker=path.join(temp,'cerebronico-raiz.json');fs.writeFileSync(marker,JSON.stringify(cfg));
  const src=fs.readFileSync(path.join(root,'server.ts'),'utf8');const start=src.indexOf('const raizEstableR32 = (() => {');const end=src.indexOf('\nconst raizResuelta =',start);assert(start>=0&&end>start);
  const code=src.slice(start,end).replaceAll('import.meta.url',JSON.stringify(pathToFileURL(path.join(app,'server.ts')).href));
  const call=new Function('path','fs','fileURLToPath','crearRequireR32','process','console',code+'\nreturn raizEstableR32;');
  const run=(env:any={})=>call(path,fs,fileURLToPath,createRequire,{env,cwd:()=>'/cwd-no-es-la-app',chdir:(p:string)=>assert.equal(p,app)},{log:()=>{}});
  assert.equal(run().datos,path.join(temp,'data'));assert.throws(()=>run({PROJECT_DIR:path.join(temp,'otra')}),/contradictoria/);
  fs.unlinkSync(marker);assert.equal(run(),null);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test('Electron usa el marcador vecino al EXE y conserva default sin él; helper incluido en empaquetado',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'r32-exe '));
 try{
  fs.mkdirSync(path.join(temp,'data'));const marker=path.join(temp,'cerebronico-raiz.json');fs.writeFileSync(marker,JSON.stringify(cfg));
  const src=fs.readFileSync(path.join(root,'electron-main.cjs'),'utf8');const start=src.indexOf('function raizDatosElectron() {'),end=src.indexOf('\nfunction arrancarServidor()',start);assert(start>=0&&end>start);
  const run=new Function('path','fs','require','process','__dirname',src.slice(start,end)+'return raizDatosElectron();');
  const req=(n:string)=>n==='./scripts/raizEstableR32.cjs'?{resolverRaizEstableR32}:require(n);
  const proc={execPath:path.join(temp,'CerebroNico.exe'),platform:'win32',env:{}};
  assert.equal(run(path,fs,req,proc,path.join(temp,'resources','app')),path.join(temp,'data'));
  fs.unlinkSync(marker);assert.equal(run(path,fs,req,proc,path.join(temp,'resources','app')),'C:\\Cerebronico');
  const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));assert(pkg.build.files.includes('scripts/raizEstableR32.cjs'));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
