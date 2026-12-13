import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
import express from 'express';
import {STATIC_SERVER_SOURCE} from '../server/sandboxEstatico';
import {leerHuellaDisco} from '../server/huellaDisco';
import {registrarPreviewComprobado} from '../server/previewComprobado';
import {plazoApi,plazoDeRuta} from '../server/middleware/plazoApi';
let correctas=0,fallidas=0;
const c=(s:string,ok:boolean)=>{ok?correctas++:fallidas++;console.log((ok?'✓ ':'✗ ')+s);};
const dir=fs.mkdtempSync(path.join(process.cwd(),'temp','r44-prueba-')),obra=path.join(dir,'obra'),vieja=path.join(dir,'vieja');
fs.mkdirSync(obra);fs.mkdirSync(vieja);for(const d of [obra,vieja]){fs.writeFileSync(path.join(d,'index.html'),'<html><body><script src="main.js"></script></body></html>');fs.writeFileSync(path.join(d,'main.js'),'console.log("'+(d===obra?'nuevo':'viejo')+'")');}
fs.writeFileSync(path.join(dir,'static.cjs'),STATIC_SERVER_SOURCE);
let hijo:any;let listener:any;let ide:any;let reinicios=0;let congelado=false;let raiz=obra;
const libre=async()=>{const app=express();const s:any=await new Promise(r=>{const x=app.listen(0,'127.0.0.1',()=>r(x));});const p=s.address().port;await new Promise(r=>s.close(r));return p;};
const puerto=await libre();
const iniciar=async(d:string)=>{if(hijo){hijo.kill();await new Promise(r=>hijo.once('exit',r));}hijo=spawn(process.execPath,[path.join(dir,'static.cjs'),d,String(puerto)],{stdio:'ignore'});for(let n=0;n<60;n++){try{const r=await fetch('http://127.0.0.1:'+puerto+'/__cn_info');if(r.ok)return; }catch{}await new Promise(r=>setTimeout(r,50));}throw new Error('Servidor estático no arrancó');};
try{
 await iniciar(obra);const url='http://127.0.0.1:'+puerto;
 let info:any=await (await fetch(url+'/__cn_info')).json();
 c('plantilla arranca y huella coincide byte a byte',info.huella.sha256===leerHuellaDisco(obra).sha256);
 const primera=info.huella.sha256;fs.writeFileSync(path.join(obra,'main.js'),'console.log("cambio sin tocar index")');
 info=await (await fetch(url+'/__cn_info')).json();c('detecta cambio JS con index idéntico',info.huella.sha256!==primera);
 fs.mkdirSync(path.join(obra,'node_modules'));fs.writeFileSync(path.join(obra,'node_modules','ruido'),'ruido');c('instalación no altera huella',leerHuellaDisco(obra).sha256===info.huella.sha256);
 const app=express();app.use(express.json());
 app.post('/api/sandbox/start',async(req,res)=>{if(req.body.reiniciar){reinicios++;if(!congelado)await iniciar(req.body.destino);}res.json({ok:true});});
 ide=await new Promise(r=>{const x=app.listen(0,'127.0.0.1',()=>r(x));});
 registrarPreviewComprobado(app,{autorizado:()=>true,resolver:(rel)=>path.resolve(raiz,rel),puertoIde:ide.address().port,puertoSandbox:puerto});
 const preparar=async(expectedRoot=obra)=>{const r=await fetch('http://127.0.0.1:'+ide.address().port+'/api/sandbox/preparar-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedRoot})});return {status:r.status,d:await r.json() as any};};
 let r=await preparar();c('preview actual verificado',r.status===200&&r.d.huella===leerHuellaDisco(obra).sha256);
 c('preview y localhost sirven mismo JS',(await (await fetch(r.d.url.replace(/\?.*/, 'main.js').replace('/main.js','/main.js'))).text()).includes('cambio')===false?false:true);
 await iniciar(vieja);r=await preparar();c('otra copia se reancla exactamente una vez',r.status===200&&r.d.reanclado&&reinicios===1);
 c('localhost ahora sirve obra nueva',(await(await fetch(url+'/main.js')).text()).includes('cambio'));
 await iniciar(vieja);congelado=true;r=await preparar();c('divergencia persistente devuelve 409 sin iframe',r.status===409&&!r.d.verificado&&reinicios===2);
 r=await preparar(vieja);c('expectedRoot distinto se rechaza antes de reiniciar',r.status===409&&reinicios===2);
 c('preparar-preview tiene plazo explícito',plazoDeRuta('/api/sandbox/preparar-preview').ms===700000);
 let callback:any;let envios=0;const mock:any={headersSent:false,writableEnded:false,setTimeout:(_ms:any,cb:any)=>{if(cb)callback=cb;},status(){return this;},json(){envios++;this.headersSent=true;this.writableEnded=true;return this;},once(){}};
 plazoApi()({method:'GET',originalUrl:'/api/prueba'} as any,mock,()=>{});callback();mock.status(200).json({ok:true});c('504 y handler tardío no escriben dos respuestas',envios===1);
 const ui=fs.readFileSync('src/components/DedicatedWebEditorView.tsx','utf8');c('vista dedicada verifica identidad y no no-cors',ui.includes('/api/sandbox/preparar-preview')&&!ui.includes('mode: "no-cors"'));
 c('ambas vistas invalidan cambios de editor',['src/components/Previsualizador.tsx','src/components/DedicatedWebEditorView.tsx'].every(p=>fs.readFileSync(p,'utf8').includes('cerebronico:editor-modificado')));
}catch(e){console.error(e);fallidas++;}
finally{if(hijo)hijo.kill();if(ide)await new Promise(r=>ide.close(r));fs.rmSync(dir,{recursive:true,force:true});}
console.log(`\n${correctas} correctas · ${fallidas} fallidas`);if(fallidas)process.exitCode=1;
