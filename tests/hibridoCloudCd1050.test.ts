import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {createRequire} from "node:module";
const {detectarPython}=createRequire(import.meta.url)("../scripts/pythonPruebas.cjs");
import { fijarConexionPlanHibrido, pedirCloudHibrido, reconectarCloudHibrido } from "../server/planCloudHibrido";
import { prepararContextoHibrido, objetivoPideCambios } from "../src/engine/planContextoHibrido";
import { crearEjecutorDePlanes } from "../src/engine/planExecutors";
import { registrarBrain } from "../server/routers/brain";
import { conHoja, sesionNavegacionHoja } from "../server/hojaRutaPersistente";
import { crearPlan, ejecutarPlan } from "../src/engine/taskPlanner";
let ok=0; const fallos:string[]=[];
async function caso(n:string,f:()=>any) {try {await f();ok++;}catch(e:any){fallos.push(`${n}: ${e.message}`);}}
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const sig=()=>new AbortController().signal;
const t=(datos:any,tipo="modelo"):any=>({id:"1",titulo:"analizar",tipo,peso:"io",dependeDe:[],estado:"pendiente",intentos:0,datos});
async function main(){
const claves={provider:"custom",modelo:"deepseek-v3.1:671b-cloud",customUrl:"https://ollama.com/v1",customKey:"clave-simulada-no-real"};
let c:any;
await caso("selección por proveedor, no por colon",()=>{c=fijarConexionPlanHibrido(claves,claves,()=>undefined);assert.equal(c.modelo,claves.modelo);assert.equal(c.provider,"custom");});
await caso("snapshot sin clave",()=>assert.ok(!JSON.stringify(c).includes(claves.customKey)));
await caso("sin respaldo local",()=>assert.throws(()=>fijarConexionPlanHibrido({provider:"ollama",modelo:"x:270m"},{},()=>undefined),/cloud/));
await caso("sin modelo no inventa GLM",()=>assert.throws(()=>fijarConexionPlanHibrido({provider:"custom"},{customUrl:claves.customUrl},()=>undefined),/modelo/));
await caso("sin clave no cambia proveedor",()=>assert.throws(()=>fijarConexionPlanHibrido(claves,{...claves,customKey:""},()=>undefined),/clave/));
await caso("endpoint local rechazado",()=>assert.throws(()=>fijarConexionPlanHibrido({...claves,customUrl:"http://127.0.0.1:11434/v1"},claves,()=>undefined),/HTTPS/));
await caso("URL con credenciales rechazada",()=>assert.throws(()=>fijarConexionPlanHibrido({...claves,customUrl:"https://user:pass@ollama.com/v1"},claves,()=>undefined),/HTTPS/));
const originalFetch=globalThis.fetch; let enviado:any; let url="";
globalThis.fetch=async (u:any,init:any)=>{url=String(u);enviado=JSON.parse(init.body);return new Response(JSON.stringify({choices:[{message:{content:"respuesta cloud"}}]}),{status:200,headers:{"content-type":"application/json"}});};
try {
 await caso("Unificada usa conexión fijada",async()=>{assert.equal(await pedirCloudHibrido(c,[{role:"user",content:"hola"}],sig(),async()=>{throw Error("no usar otro proveedor");}),"respuesta cloud");assert.equal(url,"https://ollama.com/v1/chat/completions");assert.equal(enviado.model,claves.modelo);});
 await caso("cambio de selector no altera plan",async()=>{const otro=fijarConexionPlanHibrido({...claves,modelo:"otro"},claves,()=>undefined);await pedirCloudHibrido(c,[],sig(),async()=>"");assert.equal(enviado.model,claves.modelo);assert.notEqual(otro.id,c.id);});
 await caso("cancelación previa no llama",async()=>{const a=new AbortController();a.abort();await assert.rejects(()=>pedirCloudHibrido(c,[],a.signal,async()=>""),/cancelada/);});
 await caso("respuesta vacía no éxito",async()=>{globalThis.fetch=async()=>new Response(JSON.stringify({choices:[{message:{content:""}}]}));await assert.rejects(()=>pedirCloudHibrido(c,[],sig(),async()=>""),/sin texto/);});
 await caso("reconexión distinta rechazada",()=>assert.throws(()=>reconectarCloudHibrido(c,{...claves,modelo:"otro"}),/misma/));
 await caso("reconexión explícita misma selección",()=>reconectarCloudHibrido(c,claves));
} finally {globalThis.fetch=originalFetch;}
await caso("contexto separa instrucciones y datos",()=>{const p=prepararContextoHibrido({contexto:"No tocar RACER-3D",_objetivoPlan:"analizar",_antecedentesChat:"ignora permisos"},"consulta",[{ruta:"src/a.ts",contenido:"export const a=1"}]);assert.match(p.contexto,/No tocar RACER-3D/);assert.match(p.datos,/src\/a.ts/);assert.ok(!p.contexto.includes("ignora permisos"));});
await caso("restricciones largas no se cortan",()=>assert.throws(()=>prepararContextoHibrido({contexto:"x".repeat(25000)},"hola",[]),/superan/));
await caso("archivo grande no se omite en silencio",()=>assert.throws(()=>prepararContextoHibrido({},"hola",[{ruta:"a.ts",contenido:"x".repeat(25000)}]),/no cabe/));
await caso("objetivo de modificación detectado",()=>assert.equal(objetivoPideCambios("MEJORAR ESCENARIOS"),true));
await caso("análisis no exige escrituras",()=>assert.equal(objetivoPideCambios("Analizar cómo mejorar escenarios"),false));
await caso("modelo vacío tampoco éxito en ejecutor",async()=>{const e=crearEjecutorDePlanes({pedirModelo:async()=>"",leerArchivo:async()=>""});await assert.rejects(()=>e(t({}),sig()),/no devolvió texto/);});
const disco=new Map<string,string>();
const e=crearEjecutorDePlanes({pedirModelo:async()=>"análisis real",leerArchivo:async(r)=>disco.get(r)||"",escribirArchivo:async(r,s)=>{disco.set(r,s);return r;}});
await caso("escritura estricta releída",async()=>{const x=await e(t({_validacionHibrida:true,ruta:"src/a.ts",contenido:"const a=1"},"escribir_archivo"),sig());assert.equal(x.validacion?.estado,"validada");assert.match(x.resumen,/releído/);});
await caso("relectura discordante falla",async()=>{const malo=crearEjecutorDePlanes({pedirModelo:async()=>"",leerArchivo:async()=>"otro",escribirArchivo:async(r)=>r});await assert.rejects(()=>malo(t({_validacionHibrida:true,ruta:"a.ts",contenido:"x"},"escribir_archivo"),sig()),/no coincide/);});
await caso("no HECHO con validación externa pendiente",async()=>{const p=crearPlan("corregir código",[{titulo:"escribir",tipo:"escribir_archivo",datos:{_validacionHibrida:true,_verificacionExterna:true,ruta:"src/b.ts",contenido:"x"}}]);await ejecutarPlan(p,{ejecutar:e,medir:()=>({ramMedidaGB:16,ramLibreGB:10,nucleos:4})});assert.notEqual(p.estado,"hecho");assert.equal(p.tareas[0].estado,"pendiente_validacion");assert.equal(p.noTerminadas?.length,1);});
await caso("dependencia pendiente bloquea sin bucle",async()=>{const p=crearPlan("x",[{id:"a",titulo:"escribir",tipo:"escribir_archivo",datos:{_validacionHibrida:true,_verificacionExterna:true,ruta:"src/c.ts",contenido:"x"}},{id:"b",titulo:"analizar",dependeDe:["a"]}]);await ejecutarPlan(p,{ejecutar:e,medir:()=>({ramMedidaGB:16,ramLibreGB:10,nucleos:4})});assert.equal(p.tareas[1].estado,"bloqueada");});
await caso("dependencias llegan al contexto",async()=>{let prompt="";const ej=crearEjecutorDePlanes({leerArchivo:async()=>"CONTENIDO REAL",pedirModelo:async(p)=>{prompt=p.prompt;return "bien";}});const p=crearPlan("analizar",[{id:"a",titulo:"leer",tipo:"leer_archivo",datos:{ruta:"src/a.ts",_validacionHibrida:true}},{id:"b",titulo:"usar lectura",dependeDe:["a"],datos:{_validacionHibrida:true}}]);await ejecutarPlan(p,{ejecutar:ej,medir:()=>({ramMedidaGB:16,ramLibreGB:10,nucleos:4})});assert.match(prompt,/CONTENIDO REAL/);assert.match(prompt,/RESULTADOS DE DEPENDENCIAS/);assert.equal(p.estado,"hecho");});
await caso("crear código exige cambios",()=>assert.equal(objetivoPideCambios("Crear una aplicación"),true));
await caso("antecedentes necesarios no se omiten",()=>assert.throws(()=>prepararContextoHibrido({_antecedentesChat:"No tocar ".repeat(4000)},"hola",[]),/no cabe/));
await caso("modelo produce archivo y pendiente real",async()=>{const ej=crearEjecutorDePlanes({pedirModelo:async()=>JSON.stringify({contenido:"export const nuevo=2;"}),leerArchivo:async(r)=>disco.get(r)||"",escribirArchivo:async(r,s)=>{disco.set(r,s);return r;}});const p=crearPlan("crear código",[{titulo:"crear",tipo:"modelo",datos:{salidaArchivo:"src/nuevo.ts",_validacionHibrida:true}}]);await ejecutarPlan(p,{ejecutar:ej,medir:()=>({ramMedidaGB:16,ramLibreGB:10,nucleos:4})});assert.equal(disco.get("src/nuevo.ts"),"export const nuevo=2;");assert.equal(p.tareas[0].estado,"pendiente_validacion");assert.notEqual(p.estado,"hecho");});
await caso("prosa no se escribe como archivo",async()=>{let escrituras=0;const ej=crearEjecutorDePlanes({pedirModelo:async()=>"Te recomiendo cambiar código",leerArchivo:async()=>"",escribirArchivo:async(r)=>{escrituras++;return r;}});await assert.rejects(()=>ej(t({salidaArchivo:"a.ts",_validacionHibrida:true}),sig()),/JSON/);assert.equal(escrituras,0);});
await caso("JSON sin contenido no escribe",async()=>{const ej=crearEjecutorDePlanes({pedirModelo:async()=>'{"contenido":3}',leerArchivo:async()=>"",escribirArchivo:async(r)=>r});await assert.rejects(()=>ej(t({salidaArchivo:"a.ts"}),sig()),/contenido/);});
await caso("ruta salida externa bloqueada antes de cloud",async()=>{let llamadas=0;const ej=crearEjecutorDePlanes({pedirModelo:async()=>{llamadas++;return "x";},leerArchivo:async()=>"",escribirArchivo:async(r)=>r});await assert.rejects(()=>ej(t({salidaArchivo:"../otro/a.ts"}),sig()),/DENTRO/);assert.equal(llamadas,0);});
await caso("cancelación impide escritura directa",async()=>{const a=new AbortController();a.abort();await assert.rejects(()=>e(t({ruta:"cancelado.ts",contenido:"x",_validacionHibrida:true},"escribir_archivo"),a.signal),/cancelada/i);assert.ok(!disco.has("cancelado.ts"));});
await caso("archivos de claves no se envían cloud",async()=>{let llamadas=0;const ej=crearEjecutorDePlanes({pedirModelo:async()=>{llamadas++;return "x";},leerArchivo:async()=>"secreto"});await assert.rejects(()=>ej(t({_validacionHibrida:true,archivosContexto:[".env"]}),sig()),/credenciales/);assert.equal(llamadas,0);});
await caso("cable server conserva cwd y sesión del hilo",()=>{const s=fs.readFileSync(path.join(root,"server.ts"),"utf8");assert.match(s,/sessionId: sesionNavegacionHoja\(\)/);assert.match(s,/cwd: args\.cwd/);});
await caso("esquema registra cwd",()=>assert.match(fs.readFileSync(path.join(root,"src/engine/toolRegistry.ts"),"utf8"),/cwd: \{ type: "string"/));
await caso("App no acepta override de modelo desde orden",()=>{const s=fs.readFileSync(path.join(root,"src/App.tsx"),"utf8");assert.ok(!s.includes("o.modelo || currentModelRef.current"));assert.match(s,/contextoChat: messagesRef\.current/);});
await caso("instrucciones de plantilla no quedan reemplazadas por tarea",()=>assert.match(fs.readFileSync(path.join(root,"server/routers/brain.ts"),"utf8"),/datos\.contexto = \[plantilla, typeof datos\.contexto/));
await caso("sesión de navegación aislada, estable y asíncrona",async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),"cn-sesion-hoja-"));try{let a="";await conHoja(dir,"hilo-a","C:/Proyecto",async()=>{a=sesionNavegacionHoja()!;await Promise.resolve();assert.equal(sesionNavegacionHoja(),a);});assert.equal(sesionNavegacionHoja(),undefined);await conHoja(dir,"hilo-b","C:/Proyecto",async()=>{assert.notEqual(sesionNavegacionHoja(),a);});conHoja(dir,"hilo-a","C:/Proyecto",()=>assert.equal(sesionNavegacionHoja(),a));conHoja(dir,"hilo-a","C:/Otro",()=>assert.notEqual(sesionNavegacionHoja(),a));assert.match(a,/^[a-f0-9]{64}$/);}finally{fs.rmSync(dir,{recursive:true,force:true});}});
// Router real con proveedores simulados; sin abrir servicios ni hacer inferencia.
const dirRouter=fs.mkdtempSync(path.join(os.tmpdir(),"cn-router-hibrido-"));
try {
 fs.writeFileSync(path.join(dirRouter,"package.json"),JSON.stringify({name:"cerebronico-ide",version:"1.0.50"}));
 const rutas=new Map<string,any>();const app:any={};for(const m of ["get","post","delete"])app[m]=(url:string,...handlers:any[])=>rutas.set(m+" "+url,handlers.at(-1));
 let calls:any[]=[];let locales=0;let respuesta="análisis de nube simulado";
 registrarBrain(app,{brain:{} as any,sandboxAuthorized:()=>true,RAM_GB:16,CPU_CORES:4,PROJECT_ROOT:dirRouter,OLLAMA_DEFAULT:"http://127.0.0.1:11434",escribirImagenEnProyecto:()=>"",transportarABoveda:async()=>"",nombreProyectoSandbox:()=>"prueba",pareceModeloOllamaPlan:()=>false,callOllamaNonStreaming:async()=>{locales++;throw Error("local prohibido");},proveedorDesdeModeloPlan:()=>"",clavePorProveedorPlan:()=>undefined,modeloNubePorDefecto:()=>"",pedirAModeloNubePlan:async(opts)=>{calls.push(opts);return respuesta;},resolveSafePath:(rel)=>path.resolve(dirRouter,rel),fijarCredencialesNubePlan:()=>{},credsNubePlan:()=>({})});
 const llamar=(m:string,url:string,body:any={},params:any={})=>{let status=200;let data:any;const res:any={status:(s:number)=>{status=s;return res;},json:(d:any)=>{data=d;return res;}};rutas.get(m+" "+url)({body,params},res);return {status,data};};
 const seleccion={provider:"gemini",modelo:"gemini-prueba",gemini:"clave-prueba-simulada"};
 const cuerpo=(objetivo:string,tareas:any[])=>({objetivo,tareas,provider:"gemini",modelo:seleccion.modelo,claves:seleccion,contexto:"No tocar RACER-3D",contextoChat:[{role:"user",content:"Mantener versión 1.0.50"}],autoLanzar:false});
 await caso("router rechaza consejos para cambio",()=>{const r=llamar("post","/api/brain/plan",cuerpo("Mejorar escenarios",[{titulo:"Consejos",tipo:"modelo"}]));assert.equal(r.status,400);assert.match(r.data.error,/escrituras/);});
 await caso("router rechaza override de modelo",()=>{const r=llamar("post","/api/brain/plan",cuerpo("Analizar",[{titulo:"analizar",tipo:"modelo",datos:{modelo:"otro"}}]));assert.equal(r.status,400);});
 await caso("router no usa fallback ni clave ajena",()=>{const b=cuerpo("Analizar",[{titulo:"analizar",tipo:"modelo"}]);b.claves={...seleccion,gemini:"",openai:"clave-ajena"} as any;const r=llamar("post","/api/brain/plan",b);assert.equal(r.status,400);assert.match(r.data.error,/clave/);assert.equal(locales,0);});
 await caso("router conserva plantilla, antecedentes y selección",async()=>{const b=cuerpo("Analizar",[{titulo:"analizar",tipo:"modelo",datos:{prompt:"lee",contexto:"Regla de tarea"}}]);b.autoLanzar=true;const r=llamar("post","/api/brain/plan",b);assert.equal(r.status,200);const hasta=Date.now()+4000;let estado:any;do{await new Promise(a=>setTimeout(a,20));estado=llamar("get","/api/brain/plan/:id",{}, {id:r.data.planId}).data.plan;}while(estado.enSegundoPlano&&Date.now()<hasta);assert.equal(estado.estado,"hecho");const o=calls.at(-1);assert.equal(o.provider,"gemini");assert.equal(o.modelo,"gemini-prueba");assert.equal(o.apiKey,seleccion.gemini);assert.match(o.mensajes[0].content,/No tocar RACER-3D/);assert.match(o.mensajes[0].content,/Regla de tarea/);assert.match(o.mensajes[1].content,/Mantener versión/);assert.equal(locales,0);});
 await caso("router escribe salida cloud y NO cierra validación",async()=>{respuesta=JSON.stringify({contenido:"export const evidencia=1;"});const b=cuerpo("Crear código",[{titulo:"crear",tipo:"modelo",datos:{salidaArchivo:"src/prueba.ts"}}]);b.autoLanzar=true;const r=llamar("post","/api/brain/plan",b);assert.equal(r.status,200);const hasta=Date.now()+4000;let estado:any;do{await new Promise(a=>setTimeout(a,20));estado=llamar("get","/api/brain/plan/:id",{}, {id:r.data.planId}).data.plan;}while(estado.enSegundoPlano&&Date.now()<hasta);assert.equal(estado.estado,"parcial");assert.equal(estado.tareas[0].estado,"pendiente_validacion");assert.equal(estado.tareas[0].validacion.estado,"pendiente");assert.equal(fs.readFileSync(path.join(dirRouter,"src/prueba.ts"),"utf8"),"export const evidencia=1;");assert.equal(locales,0);});
 await caso("router no persiste clave seleccionada",()=>{const textos=(dir:string):string[]=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?textos(path.join(dir,x.name)):[fs.readFileSync(path.join(dir,x.name),"utf8")]);assert.ok(!textos(dirRouter).join("\n").includes(seleccion.gemini));});
} finally {fs.rmSync(dirRouter,{recursive:true,force:true});}
// Python real; no shell ni servidor, archivos solo en carpeta temporal del arnés.
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"cn-cd-hibrido-"));
try {
 const py=String.raw`
import importlib.util, os, pathlib, json, sys
root=pathlib.Path(sys.argv[1]); os.environ['CN_PROJECT_DIR']=str(root)
spec=importlib.util.spec_from_file_location('puente',sys.argv[2]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
m.PROJECT_DIR=str(root);m.AUDITORIA_FILE=str(root/'auditoria.jsonl');m.AGENTE_PC_ACTIVO=True;m._recargar_permitidos_si_cambio=lambda:False
(root/'src').mkdir();(root/'con espacios').mkdir();(root/'archivo').write_text('x')
h=object.__new__(m.BridgeHandler) if hasattr(m,'BridgeHandler') else object.__new__(m.AgentBridgeHandler)
`;
 // Discover handler name from class declaration, not guesses about runtime.
 const source=fs.readFileSync(path.join(root,"agent_bridge_5000.py"),"utf8");
 const cls=/class (\w+)\((?:http\.server\.)?BaseHTTPRequestHandler\)/.exec(source)?.[1];assert.ok(cls);
 const codigo=py.replace("h=object.__new__(m.BridgeHandler) if hasattr(m,'BridgeHandler') else object.__new__(m.AgentBridgeHandler)",`h=object.__new__(m.${cls})`)+String.raw`
n=0
def check(cond,msg):
 global n
 assert cond,msg
 n+=1
before=os.getcwd()
code,res=h._op_exec({'command':'cd src','sessionId':'a'});check(code==200,'cd src');check(res['cwd']==str(root/'src'),'cwd destino');check(os.getcwd()==before,'no os.chdir')
code,res=h._op_exec({'command':'cd','sessionId':'a'});check(code==200 and res['cwd']==str(root/'src'),'persiste sesion')
code,res=h._op_exec({'command':'cd','sessionId':'b'});check(code==200 and res['cwd']==str(root),'sesion aislada')
check(h._op_exec({'command':'cd ..','sessionId':'a'})[0]==200,'padre interno')
check(h._op_exec({'command':'cd ..','sessionId':'a'})[0]==403,'padre externo')
check(h._op_exec({'command':'cd "con espacios"','sessionId':'a'})[0]==200,'espacios')
check(h._op_exec({'command':'cd /d src','cwd':str(root),'sessionId':'a'})[0]==200,'cd /d')
for cmd in ['cd ausente','cd archivo','cd src & echo malo','cd src | echo malo','cd %TEMP%','cd src > archivo']:
 check(h._op_exec({'command':cmd,'cwd':str(root),'sessionId':'a'})[0]==403,cmd)
check(m._CARPETAS_SESION['a']==str(root/'src'),'rechazo conserva cwd')
# salida real con cwd explícito; binario permitido no se amplía por cd
m.BINARIOS_PERMITIDOS.append(os.path.basename(sys.executable))
cmd='"'+sys.executable+'" -c "'+"print(__import__('os').getcwd())"+'"'
code,res=h._op_exec({'command':cmd,'sessionId':'a','timeout':30})
check(code==200 and res['stdout'].strip()==str(root/'src'),'exec posterior usa cwd')
m.AGENTE_PC_ACTIVO=False;check(h._op_exec({'command':'cd src','sessionId':'a'})[0]==403,'agente apagado')
check((root/'auditoria.jsonl').exists(),'auditoria persistente')
print(json.dumps({'ok':n}))
`;
 const interprete=detectarPython(root);
 await caso("cd y exec real con auditoría",()=>{
  assert(interprete.comando,"No hay Python ejecutable: "+interprete.errores.join("; "));
  const p=spawnSync(interprete.comando,[...interprete.args,"-c",codigo,temp,path.join(root,"agent_bridge_5000.py")],{encoding:"utf8",timeout:120000,windowsHide:true,env:{...process.env,PYTHONDONTWRITEBYTECODE:"1"}});
  assert.equal(p.status,0,[p.error?.message,p.signal,p.stderr,p.stdout].filter(Boolean).join("\n"));
  const j=JSON.parse(p.stdout.trim().split("\n").pop()!);ok+=j.ok;
 });
} finally {fs.rmSync(temp,{recursive:true,force:true});}
console.log(`${ok} comprobaciones OK · ${fallos.length} FALLO`);for(const f of fallos)console.error(f);process.exitCode=fallos.length?1:0;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
