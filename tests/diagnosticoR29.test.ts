import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
const {detectarPython}=createRequire(import.meta.url)('../scripts/pythonPruebas.cjs');
import {fileURLToPath} from 'node:url';
import {raizExplicitaR29,argumentosLecturaR29,lecturaPCCloudR29,aliasWebR29} from '../server/diagnosticoR29';
import {getToolSpec,registerBuiltinPacks} from '../src/engine/toolRegistry';
import {normalizarRuta} from '../src/engine/rutasAtomicas';
import {VerificacionPCerebro} from '../server/pcerebroVerificacion';
const raiz=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
test('raíz con espacios sólo por selección/pedido actual y PC ON',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'r29 raiz '));
 try {
  assert.equal(raizExplicitaR29({prompt:'estamos en dev, haz un diagnostico, esta en nuestra raiz '+d},true),normalizarRuta(fs.realpathSync(d)));
  assert.equal(raizExplicitaR29({raizProyecto:d},true),normalizarRuta(fs.realpathSync(d)));
  assert.equal(raizExplicitaR29({raizProyecto:d},false),null);
  assert.equal(raizExplicitaR29({history:[{content:'nuestra raiz '+d}],prompt:'hola'},true),null);
  assert.equal(raizExplicitaR29({prompt:'log\nnuestra raiz '+d},true),null);
  assert.equal(raizExplicitaR29({raizProyecto:d+'/no-existe'},true),null);
  assert.equal(raizExplicitaR29({prompt:'nuestra raiz "'+d+'"'},true),normalizarRuta(fs.realpathSync(d)));
 }finally{fs.rmSync(d,{recursive:true,force:true});}
});
test('ruta canónica Windows usa el mismo formato del registro, sin cambiar la autorización',t=>{
 t.mock.method(fs,'realpathSync',()=>String.raw`C:\Cerebronico\fuentes con espacios`);
 t.mock.method(fs,'statSync',()=>({isDirectory:()=>true}));
 assert.equal(raizExplicitaR29({raizProyecto:raiz},true),'C:/Cerebronico/fuentes con espacios');
 assert.equal(raizExplicitaR29({raizProyecto:raiz},false),null);
 assert.equal(raizExplicitaR29({raizProyecto:'relativa'},true),null);
});
test('cloud pide páginas; local y legado mantienen lectura íntegra',()=>{
 assert.deepEqual(argumentosLecturaR29({path:'a'},true),{path:'a',offset:0,max_chars:12000});
 assert.deepEqual(argumentosLecturaR29({path:'a',offset:12000,max_chars:20},true),{path:'a',offset:12000,max_chars:20});
 assert.deepEqual(argumentosLecturaR29({path:'a'},false),{path:'a'});
 assert.throws(()=>argumentosLecturaR29({offset:-1},true));
 assert.throws(()=>argumentosLecturaR29({max_chars:999999},true));
 assert(lecturaPCCloudR29({proveedor:'zai',localVerificado:false}));
 assert(!lecturaPCCloudR29({proveedor:'ollama',localVerificado:true}));
 registerBuiltinPacks();const spec=getToolSpec('pc_read_file')!;
 assert('offset' in spec.parameters.properties);assert('max_chars' in spec.parameters.properties);
});
test('alias web sin inventar autorización; requiere confirmación explícita',()=>{
 assert.deepEqual(aliasWebR29('web_buscar_web',{query:'prueba'}),{name:'abrir_red',args:{preguntas:['prueba'],confirmar:false}});
 assert.equal(aliasWebR29('otro',{}),null);
 assert.equal(aliasWebR29('web_buscar_web',{consulta:'prueba',confirmar:true})?.args.confirmar,true);
});
test('continuidad cloud supera 96 pasos; repetición y límites explícitos siguen activos',()=>{
 const v=new VerificacionPCerebro(512,Infinity);
 for(let i=0;i<140;i++){v.paso();v.resultado('read_file',{path:String(i)},'dato'+i);}
 v.resultado('read_file',{path:'igual'},'x');v.resultado('read_file',{path:'igual'},'x');assert.throws(()=>v.resultado('read_file',{path:'igual'},'x'),/tres veces/);
 const corto=new VerificacionPCerebro(1,Infinity);corto.paso();assert.throws(()=>corto.paso(),/pasos/);
 const s=fs.readFileSync(path.join(raiz,'server/cicloOpenAICompat.ts'),'utf8');assert(s.includes('new VerificacionPCerebro(512,Infinity)'));assert(s.includes('opts.maxPasos ?? 256'));assert(s.includes('ctx.isAborted()'));
});
test('puente real sin servidor: páginas Unicode reconstruyen el archivo; comandos buenos/malos y timeout',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'r29-puente-'));
 const codigo=String.raw`
import importlib.util, pathlib, os, sys, json, types, subprocess
root=pathlib.Path(sys.argv[1]);os.environ['CN_PROJECT_DIR']=str(root)
spec=importlib.util.spec_from_file_location('puente_r29',sys.argv[2]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
m.PROJECT_DIR=str(root);m.AUDITORIA_FILE=str(root/'auditoria.jsonl');m._recargar_permitidos_si_cambio=lambda:False
m.AGENTE_PC_ACTIVO=True;m.BINARIOS_PERMITIDOS=['echo','node','npm','git','cat'];m.NATIVOS_WINDOWS=['tasklist','findstr','echo']
h=object.__new__(m.PuenteHandler);h._resolver=lambda p:str(root/pathlib.Path(p).name)
texto=('á🙂 prueba\n'*12000);(root/'grande.txt').write_text(texto,encoding='utf8')
offset=0;partes=[]
while True:
 code,r=h._op_fs_read({'path':'grande.txt','offset':offset,'max_chars':12000});assert code==200 and r['ok'];assert len(r['content'])<=12000
 partes.append(r['content'])
 if r['completo']:break
 assert r['siguienteOffset']>offset;offset=r['siguienteOffset']
assert ''.join(partes)==texto
assert h._op_fs_read({'path':'grande.txt'})[1]['content']==texto
assert h._op_fs_read({'path':'grande.txt','max_chars':-1})[0]==400
# Contrato de las rutas reales: no basta probar _op_fs_read directamente.
h._check_auth=lambda:True
response={}
h._send_json=lambda code,obj:response.update({'code':code,'obj':obj})
h.path='/api/fs/read';h._read_body=lambda:json.dumps({'path':'grande.txt','offset':12000,'max_chars':200}).encode('utf8')
h._post_interno();assert response['code']==200 and response['obj']['content']==texto[12000:12200] and response['obj']['siguienteOffset']==12200
h.path='/api/fs/read?path=grande.txt&offset=12000&max_chars=200'
h.do_GET();assert response['code']==200 and response['obj']['content']==texto[12000:12200]
h.path='/api/fs/read?path=grande.txt&offset=no-numero';h.do_GET();assert response['code']==400
h.path='/tools/call';h._read_body=lambda:json.dumps({'name':'fs_read','arguments':{'path':'grande.txt','offset':12000,'max_chars':200}}).encode('utf8')
h._post_interno();assert response['code']==200 and response['obj']['content']==texto[12000:12200]
h._check_auth=lambda:False;response.clear();h.path='/api/fs/read';h._post_interno();assert not response
h.path='/api/fs/read?path=grande.txt';h.do_GET();assert not response
h._check_auth=lambda:True
(root/'lineas.txt').write_text('uno\ndos\ntres\n',encoding='utf8')
rr=h._op_fs_read({'path':'lineas.txt','start':2,'end':3})[1];assert rr['content']=='2: dos\n3: tres\n' and rr['totalLines']==3
h.path='/api/fs/read';h._read_body=lambda:json.dumps({'path':'lineas.txt','start':2,'end':3}).encode('utf8');h._post_interno();assert response['obj']['content']==rr['content']
h.path='/api/fs/read?path=lineas.txt&start=2&end=3';h.do_GET();assert response['obj']['content']==rr['content']
h.path='/api/fs/read?path=lineas.txt&start=no-numero';h.do_GET();assert response['code']==400
# Usa el parser Windows sin cambiar el os global del arnés.
m.os=types.SimpleNamespace(**{k:getattr(os,k) for k in dir(os)});m.os.name='nt'
assert m._validar_comando('netstat -ano | findstr ":5000"')[0] is not None
assert m._validar_comando('netstat -b')[0] is None
assert m._validar_comando('powershell "Get-Process | Where-Object {$_.ProcessName -like \'*cerebro*\'} | Select-Object ProcessName,Id"')[0] is not None
assert m._validar_comando('powershell "Get-Process | Where-Object {$_.ProcessName -like \'*node*\' -or $_.ProcessName -like \'*python*\'} | Select ProcessName,Id"')[0] is not None
assert m._validar_comando('powershell "Get-Process; Remove-Item a"')[0] is None
assert m._validar_comando('powershell "Get-Process | Invoke-Expression"')[0] is None
assert m._validar_comando('powershell "Get-Process | Where-Object {$_.ProcessName -like \'*x*\'}')[0] is None
p=m._cd_prefijo_r29('cd "C:\\carpeta con espacios" && node --version');assert p==('C:\\carpeta con espacios','node --version')
assert m._validar_comando('node --version && echo x')[0] is None
assert m._validar_comando('tasklist /fi "imagename eq node*"')[0] is not None
m.AGENTE_PC_ACTIVO=False;assert m._validar_comando('netstat -ano')[0] is None
m.AGENTE_PC_ACTIVO=True
# Ejecución inyectada: no se ejecuta PowerShell ni shell en el arnés.
seen={};m.shutil.which=lambda b:'/fake/'+b
m._carpeta_proyecto=lambda p,base=None:str(root)
m._auditar=lambda *a:None
m.subprocess.run=lambda argv,**kw:(seen.update({'argv':argv,**kw}) or types.SimpleNamespace(returncode=0,stdout='ok',stderr=''))
code,r=h._op_exec({'command':'node --version','timeout':180});assert code==200 and seen['timeout']==180 and seen['shell']==False
code,r=h._op_exec({'command':'cd "con espacios" && node --version','timeout':180});assert code==200 and seen['argv']==['node','--version']
m.subprocess.run=lambda *a,**k:types.SimpleNamespace(returncode=1,stdout='',stderr='falló')
assert h._op_exec({'command':'node --version'})[1]['ok']==False
print('R29 Python: 32 contratos correctos')
`;
 try {
  const py=detectarPython(raiz);assert(py.comando,'Python no ejecutable: '+py.errores.join('; '));
  const p=spawnSync(py.comando,[...py.args,'-c',codigo,d,path.join(raiz,'agent_bridge_5000.py')],{encoding:'utf8',timeout:15000,windowsHide:true,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
  assert.equal(p.status,0,[p.error?.message,p.signal,p.stderr,p.stdout].filter(Boolean).join('\n'));assert.match(p.stdout,/32 contratos/);
 }finally{fs.rmSync(d,{recursive:true,force:true});}
});
