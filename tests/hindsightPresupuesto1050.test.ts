import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
// Prueba de funciones reales del daemon, sin abrir HTTP ni depender de Ollama vivo.
test('recall: acentos, cache, coseno, presupuesto y degradación sin desactivar embeddings',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'cn-recall-presupuesto-'));
 const py=String.raw`
import os, sys, importlib.util, json
os.environ['CN_HINDSITE_MIRROR']=os.path.join(sys.argv[2],'espejo.json')
os.environ['CN_HINDSITE_EXPORTS']=os.path.join(sys.argv[2],'exports')
os.environ['CN_DATA_ROOT']=sys.argv[2]
os.environ['HINDSITE_API_URL']=''
os.environ['CN_EMBED_ACTIVO']='1'
spec=importlib.util.spec_from_file_location('daemon',sys.argv[1]);d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d)
clock=[100.0];d.time.monotonic=lambda:clock[0]
units=[{'id':'a','type':'experience','text':'El guard JSON bloquea COMAS de MÁS en el parser','tags':[]},{'id':'b','type':'experience','text':'RAM y modelo residente','tags':[]}]
d._leer_espejo=lambda:{'units':units,'pages':{}}
calls=[]
def lento(req, timeout):
 calls.append((req.full_url,timeout));clock[0]+=timeout;raise TimeoutError('Ollama lento simulado')
d.urllib.request.urlopen=lento;d._EMBED_VIVO={'ok':None,'comprobado':0}
r=d.h_recall({'query':'cOmAs de mÁS en JSON'})
assert r['ok'] and r['recall'][0]['id']=='a' and r['metodo']=='bm25-espejo'
assert not calls and d.EMBED_ACTIVO, 'Sin unidades vectorizadas recall no consulta Ollama'
units[0]['vec']=[1.0,0.0];units[1]['vec']=[0.0,1.0]
inicio=clock[0];r=d.h_recall({'query':'COMAS más JSON'})
assert r['metodo']=='bm25-espejo' and r['recall'][0]['id']=='a'
assert clock[0]-inicio<=2.001 and len(calls)==1, 'show y tags no suman dos ventanas'
assert calls[0][1]<=2.0 and d.EMBED_ACTIVO
# Un timeout de embedding no compra un segundo recorte con otra ventana completa.
calls.clear();d._EMBED_VIVO={'ok':True,'comprobado':d.time.time()};inicio=clock[0]
r=d.h_recall({'query':'comas JSON'})
assert clock[0]-inicio<=2.001 and len(calls)==1 and r['metodo']=='bm25-espejo'
# Un error rápido permite el segundo recorte, pero sólo con el resto del tiempo.
calls.clear()
def rapido(req,timeout):
 calls.append(timeout);clock[0]+=0.25;raise ValueError('entrada rechazada')
d.urllib.request.urlopen=rapido;d._EMBED_CACHE.clear();d._EMBED_VIVO={'ok':True,'comprobado':d.time.time()}
assert d._embed('query nueva',presupuesto=0.5) is None
assert len(calls)==2 and calls[1]<calls[0]
# Coseno realmente utilizado se declara como tal, con cache sin red.
calls.clear();d._EMBED_CACHE[d._norm('comas JSON')]=[1.0,0.0]
r=d.h_recall({'query':'comas JSON'})
assert r['metodo']=='bm25+coseno' and 'coseno' in r['recall'][0] and not calls
# Consulta sin coincidencias no inventa resultados ni paga una conexión.
r=d.h_recall({'query':'unicornio zzz qqq'})
assert r['recall']==[] and r['metodo']=='bm25-espejo' and not calls
print('acento, BM25, coseno, cache, timeout compartido, recortes y embeddings activos: OK')
`;
 try{
  const r=spawnSync(process.platform==='win32'?'python':'python3',['-c',py,path.resolve('scripts/hindsight_daemon.py'),dir],{encoding:'utf8',timeout:15000,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  assert.equal(r.status,0,(r.stdout||'')+(r.stderr||'')+String(r.error||''));
 }finally{rmSync(dir,{recursive:true,force:true});}
});
