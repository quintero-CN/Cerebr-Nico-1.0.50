import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
async function ensayo(modo='normal'){
 const requests:any[]=[];let ps=0;let activos=true;const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cn-fluidez-'));const out=path.join(dir,'resultado.json');
 const server=http.createServer(async(req,res)=>{
  let data='';for await(const c of req)data+=c;const b=data?JSON.parse(data):null;requests.push({ruta:req.url,b});res.setHeader('content-type','application/json');
  if(req.url==='/api/tags')res.end(JSON.stringify({models:[{name:'llm:4b'},{name:'embed:small'}]}));
  else if(req.url==='/api/ps'){ps++;res.end(JSON.stringify({models:[{name:'llm:4b'},...((modo==='pierde-embed'&&ps>1)||modo==='sin-embed'?[]:[{name:'embed:small'}])]}));}
  else if(req.url==='/api/show')res.end(JSON.stringify(b.model==='embed:small'?{capabilities:['embedding']}:{capabilities:['completion'],...(modo==='cloud'?{remote_host:'https://example.invalid'}:{})}));
  else if(req.url==='/api/chat'){
   assert.equal(b.keep_alive,-1);assert.equal(b.think,false);assert.equal(b.stream,true);assert.equal(b.model,'llm:4b');
   res.setHeader('content-type','application/x-ndjson');res.write(JSON.stringify({message:{content:'Respuesta breve'},done:false})+'\n');res.end(JSON.stringify({done:true,eval_count:4,eval_duration:100000000,prompt_eval_count:20,prompt_eval_duration:1000000,load_duration:0})+'\n');
  }else{res.statusCode=400;res.end('{}');}
 });
 server.listen(0,'127.0.0.1');await new Promise<void>(r=>server.once('listening',r));const port=(server.address() as any).port;
 try{
  const child=spawn(process.execPath,['scripts/medir-fluidez-local.mjs','--ollama',`http://127.0.0.1:${port}`,'--salida',out],{cwd:process.cwd(),env:process.env});let text='';child.stdout.on('data',d=>text+=d);child.stderr.on('data',d=>text+=d);const code=await new Promise<number|null>(r=>child.once('exit',r));const report=fs.existsSync(out)?JSON.parse(fs.readFileSync(out,'utf8')):null;return {code,text,report,requests};
 }finally{server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));fs.rmSync(dir,{recursive:true,force:true});}
}
test('medidor real contra Ollama simulado hace 12 muestras sin descargar ni expulsar',async()=>{
 const r=await ensayo();assert.equal(r.code,0,r.text);assert.equal(r.report.muestras.length,12);assert.equal(r.report.resumen.length,4);assert(r.report.coexistencia_probada);assert.deepEqual(r.report.embeddings_iniciales,['embed:small']);assert(r.report.muestras.every((x:any)=>x.tokens_s===40&&x.primer_token_ms>=0&&x.total_ms>0));
 assert(r.requests.every(x=>['/api/tags','/api/show','/api/ps','/api/chat'].includes(x.ruta)));assert(r.requests.filter(x=>x.ruta==='/api/chat').every(x=>x.b.keep_alive===-1));
});
test('perder embeddings detiene medición: no se valida ni se publica perfil',async()=>{
 const r=await ensayo('pierde-embed');assert.equal(r.code,1);assert.equal(r.report,null);assert(r.text.includes('residencia de embeddings'));assert.equal(r.requests.filter(x=>x.ruta==='/api/chat').length,1);
});
test('modelo cloud se rechaza antes de la primera generación',async()=>{
 const r=await ensayo('cloud');assert.equal(r.code,1);assert.equal(r.report,null);assert.equal(r.requests.filter(x=>x.ruta==='/api/chat').length,0);
});

test('sin embeddings residentes se detiene antes de generar, sin ocultar el requisito',async()=>{const r=await ensayo('sin-embed');assert.equal(r.code,1);assert.equal(r.report,null);assert.match(r.text,/No hay embeddings residentes/);assert.equal(r.requests.filter(x=>x.ruta==='/api/chat').length,0);});
