import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
const root=process.cwd();
test('wrapper real carga SDK desde vendor cuando falta el enlace npm',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'hs-r16-'));
 try {
  fs.mkdirSync(path.join(d,'scripts'));fs.copyFileSync(path.join(root,'scripts/hindsight_agent_server.mjs'),path.join(d,'scripts/hindsight_agent_server.mjs'));
  fs.mkdirSync(path.join(d,'vendor/hindsight-agent-sdk/dist'),{recursive:true});
  for(const n of ['package.json','dist/index.js'])fs.copyFileSync(path.join(root,'vendor/hindsight-agent-sdk',n),path.join(d,'vendor/hindsight-agent-sdk',n));
  // Sólo la dependencia del SDK real, no un manifiesto simulado.
  fs.mkdirSync(path.join(d,'node_modules/@vectorize-io'),{recursive:true});
  const cliente=fs.realpathSync(path.join(root,'node_modules/@vectorize-io/hindsight-client'));
  fs.symlinkSync(cliente,path.join(d,'node_modules/@vectorize-io/hindsight-client'),process.platform==='win32'?'junction':'dir');
  const r=spawnSync(process.execPath,[path.join(d,'scripts/hindsight_agent_server.mjs'),'--tools'],{encoding:'utf8',timeout:10000});
  assert.equal(r.status,0,r.stderr);const m=JSON.parse(r.stdout);assert.equal(m.tools.length,9);assert(m.tools.some((t:any)=>t.name==='agent_knowledge_recall'));assert(m.tools.find((t:any)=>t.name==='agent_knowledge_delete_page').destructive);
 } finally {fs.rmSync(d,{recursive:true,force:true});}
});
test('sin SDK real no se publica un manifiesto inventado ni se informa éxito',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'hs-r16-falta-'));
 try {
  fs.mkdirSync(path.join(d,'scripts'));fs.copyFileSync(path.join(root,'scripts/hindsight_agent_server.mjs'),path.join(d,'scripts/hindsight_agent_server.mjs'));
  const r=spawnSync(process.execPath,[path.join(d,'scripts/hindsight_agent_server.mjs'),'--tools'],{encoding:'utf8',timeout:10000});
  assert.notEqual(r.status,0);assert.equal(r.stdout,'');assert.match(r.stderr,/SDK Hindsight real/);
 } finally {fs.rmSync(d,{recursive:true,force:true});}
});
