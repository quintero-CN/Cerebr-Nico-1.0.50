import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import express from 'express';
import {registrarPreviewComprobado} from '../server/previewComprobado';
let correctas=0,fallidas=0;
const c=async(n:string,fn:()=>any)=>{try{await fn();correctas++;console.log('PASS '+n);}catch(e){fallidas++;console.error('FAIL '+n,e);}};
const dir=fs.mkdtempSync(path.join(process.cwd(),'temp','preview-r52-'));
const obra=path.join(dir,'obra');fs.mkdirSync(obra);const index='<html><head><title>Obra R52</title></head><body><script type="module" src="/main.js"></script></body></html>';
fs.writeFileSync(path.join(obra,'index.html'),index);fs.writeFileSync(path.join(obra,'main.js'),'export const version="A";');
const listen=(a:any)=>new Promise<any>(r=>{const s=a.listen(0,'127.0.0.1',()=>r(s));});
let html=index,missing=false,propio:{raiz:string;pid:number}|null={raiz:obra,pid:12345},starts=0,cambioPid=false;
const native=express();native.get('/__cn_info',(_q,r)=>r.status(404).end());
native.get('/',(_q,r)=>r.type('html').send(html));native.get('/main.js',(_q,r)=>{if(cambioPid)propio={raiz:obra,pid:67890};missing?r.status(404).end():r.type('js').send(fs.readFileSync(path.join(obra,'main.js'),'utf8'));});
native.get('/@vite/client',(_q,r)=>r.type('js').send('export {};'));
const sb=await listen(native),app=express();app.use(express.json());const ide=await listen(app);
app.post('/api/sandbox/start',(_q,r)=>{starts++;r.status(409).json({ok:false,error:'Servidor no reconocido; no se sustituye para ocultar el fallo.'});});
registrarPreviewComprobado(app,{autorizado:()=>true,resolver:p=>path.resolve(obra,p),puertoIde:ide.address().port,puertoSandbox:sb.address().port,procesoPropio:()=>propio,plazoMs:5000});
const pedir=()=>fetch(`http://127.0.0.1:${ide.address().port}/api/sandbox/preparar-preview`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({expectedRoot:obra})});
try{
await c('servidor propio sin __cn_info verifica raíz y HTTP sin reiniciar',async()=>{const r=await pedir(),d:any=await r.json();assert.equal(r.status,200);assert.equal(d.modo,'servidor-propio');assert.equal(d.huellaServidorVerificada,false);assert.equal(starts,0);});
await c('transformación de HTML conserva referencias y no exige hash del HTML bruto',async()=>{html=index.replace('<head>','<head><script type="module" src="/@vite/client"></script>');const r=await pedir();assert.equal(r.status,200);assert.equal(starts,0);});
await c('versión nueva del recurso aparece también por HTTP directo',async()=>{fs.writeFileSync(path.join(obra,'main.js'),'export const version="B";');assert.equal((await pedir()).status,200);assert.match(await(await fetch(`http://127.0.0.1:${sb.address().port}/main.js`)).text(),/version="B"/);});
await c('recurso ausente falla y siguiente preparación se recupera',async()=>{missing=true;const r=await pedir(),d:any=await r.json();assert.equal(r.status,409);assert.match(d.error,/Recurso no servido/);missing=false;assert.equal((await pedir()).status,200);});
await c('HTML ajeno no pasa solo por responder HTTP 200',async()=>{html='<html><body>Otra obra</body></html>';const r=await pedir();assert.equal(r.status,409);html=index;});
await c('cambio de PID durante la comprobación no publica',async()=>{cambioPid=true;const r=await pedir(),d:any=await r.json();assert.equal(r.status,409);assert.match(d.error,/Cambió el proceso/);cambioPid=false;propio={raiz:obra,pid:12345};});
await c('puerto ajeno vivo no se acepta como servidor propio',async()=>{propio={raiz:path.join(dir,'otra'),pid:12345};assert.equal((await pedir()).status,409);assert.equal(starts,1);});
await c('sin dueño no se fabrica huella ni éxito',async()=>{propio=null;assert.equal((await pedir()).status,409);assert.equal(starts,2);});
await c('catálogo registra esta prueba, binarios se muestran sin editar',()=>{assert.match(fs.readFileSync('scripts/validar.mjs','utf8'),/tests\/previewR52.test.ts/);assert.match(fs.readFileSync('src/components/CodeEditor.tsx','utf8'),/if \(file.isBinary\) return/);});
}finally{sb.closeAllConnections();ide.closeAllConnections();await Promise.all([new Promise<void>(r=>sb.close(()=>r())),new Promise<void>(r=>ide.close(()=>r()))]);fs.rmSync(dir,{recursive:true,force:true});}
console.log(`RESULTADO previewR52: ${correctas} correctas · ${fallidas} fallidas`);if(fallidas)process.exitCode=1;
