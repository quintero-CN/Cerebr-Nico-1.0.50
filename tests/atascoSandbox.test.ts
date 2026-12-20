/**
 * atascoSandbox.test.ts — v1.87.1 · EL PROYECTO ANTERIOR QUE NO SE IBA NUNCA
 * =========================================================================
 * Sesión 1793219578712, mensaje 18: «en el sandbox no se generó nada, lo que se
 * ve es un proyecto viejo y erróneo». Mensaje 15: «❌ No pude listar: Ruta no
 * encontrada: /api/fs/list».
 *
 * Son dos atascos distintos y los dos se congelan acá:
 *
 *   1. `/api/sandbox/start` devolvía `alreadyRunning` en cuanto el proceso
 *      estaba vivo, SIN mirar qué raíz servía. Con el preview vivo, fijar otra
 *      carpeta no cambiaba nada: nunca había reinicio. La valla exige que el
 *      destino se resuelva ANTES de esa decisión, que se compare con la raíz
 *      arrancada, y que una raíz distinta pare y re-arranque.
 *
 *   2. El puente del PC atendía `/api/fs/read` y `/api/fs/list` SOLO por GET,
 *      mientras la IDE los llama por POST (bridgeFetch manda cuerpo). Leer y
 *      listar morían en 404; escribir funcionaba. El defecto se siembra por
 *      lectura de fuente: si alguien mueve esos bloques fuera de `do_POST`,
 *      esto se pone rojo.
 */
import fs, { readFileSync } from "node:fs";
import os from "node:os";
import {spawnSync} from "node:child_process";
import {createRequire} from "node:module";
import {transformSync} from "esbuild";
import {argumentosLecturaR29} from "../server/diagnosticoR29";
const {detectarPython}=createRequire(import.meta.url)("../scripts/pythonPruebas.cjs");
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (rel: string) => readFileSync(path.join(RAIZ, rel), "utf8");

let correctas = 0;
let fallidas = 0;
function comprobar(nombre: string, cond: boolean, detalle = "") {
  if (cond) { correctas++; console.log(`  ✔ ${nombre}`); }
  else { fallidas++; console.log(`  ✗ ${nombre}${detalle ? ` — ${detalle}` : ""}`); }
}
function seccion(t: string) { console.log(`\n${t}`); }

const servidor = leer("server.ts");
const estado = leer("server/estado/sandbox.ts");
const puente = leer("agent_bridge_5000.py");
// R31: probar las puertas, no congelar la grafía de una llamada antigua.
const pruebaDir=fs.mkdtempSync(path.join(os.tmpdir(),"atasco-r31-"));
let contrato:{post:boolean;get:boolean;auth:boolean}={post:false,get:false,auth:false};
try {
 const py=detectarPython(RAIZ);if(!py.comando)throw new Error("Python no ejecutable: "+py.errores.join("; "));
 const guion=String.raw`
import importlib.util, pathlib, os, sys, json
root=pathlib.Path(sys.argv[1]);os.environ['CN_PROJECT_DIR']=str(root)
spec=importlib.util.spec_from_file_location('puente_atasco',sys.argv[2]);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
h=object.__new__(m.PuenteHandler);h._resolver=lambda p:str(root/pathlib.Path(p).name)
h._check_auth=lambda:True
(root/'a.txt').write_text('0123456789',encoding='utf8');r={}
h._send_json=lambda c,o:r.update({'code':c,'obj':o})
h.path='/api/fs/read';h._read_body=lambda:json.dumps({'path':'a.txt','offset':2,'max_chars':3}).encode()
h._post_interno();post=r['code']==200 and r['obj'].get('content')=='234'
h.path='/api/fs/list';h._read_body=lambda:json.dumps({'path':str(root)}).encode();h._resolver=lambda p:str(root)
h._post_interno();post=post and r['code']==200 and any(x.get('name')=='a.txt' for x in r['obj'].get('items',[]))
h._resolver=lambda p:str(root/pathlib.Path(p).name)
h.path='/api/fs/read?path=a.txt&offset=2&max_chars=3';h.do_GET();get=r['code']==200 and r['obj'].get('content')=='234'
h._resolver=lambda p:str(root);h.path='/api/fs/list?path='+str(root);h.do_GET();get=get and r['code']==200 and any(x.get('name')=='a.txt' for x in r['obj'].get('items',[]))
h._check_auth=lambda:False;r.clear();h.path='/api/fs/read';h._post_interno();h.do_GET();auth=not r
print(json.dumps({'post':post,'get':get,'auth':auth}))
`;
 const resultado=spawnSync(py.comando,[...py.args,'-c',guion,pruebaDir,path.join(RAIZ,'agent_bridge_5000.py')],{encoding:'utf8',timeout:15000,windowsHide:true,env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}});
 if(resultado.status!==0)throw new Error([resultado.error?.message,resultado.signal,resultado.stderr,resultado.stdout].filter(Boolean).join('\n'));
 contrato=JSON.parse(resultado.stdout.trim().split('\n').pop()!);
} catch(e:any){comprobar('contrato ejecutable de lectura/listado no se omite',false,e.message);}
finally{fs.rmSync(pruebaDir,{recursive:true,force:true});}


console.log("\n🧱 EL ATASCO DEL PROYECTO ANTERIOR — v1.87.1\n");

seccion("1 · El estado guarda QUÉ raíz está sirviendo");
{
  comprobar("el módulo tiene el dato (no una variable suelta en el monolito)", /let raizServida: string \| null = null;/.test(estado));
  comprobar("exporta el registro", /export function registrarRaizServida\(raiz: string\): void/.test(estado));
  comprobar("exporta la lectura", /export function raizServidaActual\(\): string \| null/.test(estado));
  comprobar("registrar normaliza a string y admite vacío como null", /raizServida = raiz \? String\(raiz\) : null;/.test(estado));
}

seccion("2 · La decisión de «ya corre» ahora compara raíces");
{
  const modulo = leer("server/sandboxArranque.ts");
  comprobar("la decisión vive en su módulo (el monolito no crece)", /export async function prepararArranque\(deps: DepsArranque\): Promise<DecisionArranque>/.test(modulo));
  comprobar("el monolito pasa la raíz confirmada y conserva el destino explícito cuando no hay registro", /prepararArranque\(\{ base: PROJECT_ROOT, destino: raizConfirmada \?\? req\.body\?\.destino, vinculada: otraObraAbierta\(\) \|\| leerRutaVinculada\(PROJECT_ROOT\)/.test(servidor));
  comprobar("y solo corta cuando el módulo dice que YA corre lo pedido", /if \(arranque\.yaCorre\) return res\.json\(\{ ok: true, alreadyRunning: true/.test(servidor));
  comprobar("el módulo resuelve el destino con la MISMA autoridad de siempre", /resolverDestinoSandbox\(deps\.base, deps\.destino, deps\.vinculada\)/.test(modulo));
  comprobar("compara la raíz pedida con la que se está sirviendo", /mismaRaiz\(deps\.raizEnCurso, raiz\)/.test(modulo));
  comprobar("la comparación es por ruta resuelta, no por texto", /path\.resolve\(a\) === path\.resolve\(b\)/.test(modulo));
  comprobar("misma raíz → yaCorre (el caso normal no reinicia nada)", /if \(mismaRaiz\(deps\.raizEnCurso, raiz\)\) return \{ yaCorre: true/.test(modulo));
  comprobar("raíz distinta → se declara en el log con las dos rutas", /El preview servía «\$\{deps\.raizEnCurso \?\? "\(raíz no registrada\)"\}» y la raíz pedida es «\$\{raiz\}»/.test(modulo));
  comprobar("raíz distinta → se para el PID viejo y se sigue (no se retorna yaCorre)", /if \(deps\.pid\) \{[\s\S]{0,900}killPortListeners\(deps\.puerto\)/.test(modulo) && /return \{ yaCorre: false, \.\.\.plano, reiniciado: true \}/.test(modulo));
  comprobar("el puerto se limpia solo si algo quedó escuchando", /if \(await deps\.isPortUp\(deps\.puerto, 1200\)\) await deps\.killPortListeners\(deps\.puerto\)/.test(modulo));
  comprobar("no queda una segunda resolución del destino en el monolito", !/resolverDestinoSandbox\(PROJECT_ROOT/.test(servidor));
}

seccion("3 · La raíz se registra cuando de verdad arrancó");
{
  const registros = (servidor.match(/registrarRaizServida\(raizProyecto\)/g) || []).length;
  comprobar("hay DOS registros: rama estática y rama npm", registros === 2, String(registros));
  comprobar("la estática solo registra si el puerto subió", /if \(staticUp\) registrarRaizServida\(raizProyecto\);/.test(servidor));
  comprobar("la npm solo registra si el proceso quedó vivo", /if \(vivo\) registrarRaizServida\(raizProyecto\);/.test(servidor));
  comprobar("el import trae las dos funciones del estado", /raizServidaActual, registrarRaizServida/.test(servidor));
  comprobar("el monolito ya no resuelve el destino por su cuenta (vive en el módulo)", (servidor.match(/resolverDestinoSandbox/g) || []).length === 0);
}

seccion("4 · El puente contesta POST, que es como lo llama la IDE");
{
  const iPost = puente.indexOf("def do_POST(self):");
  const iGet = puente.indexOf("def do_GET(self):");
  const iReadPost = puente.indexOf('if parsed.path == "/api/fs/read":', iPost);
  const iListPost = puente.indexOf('if parsed.path == "/api/fs/list":', iPost);
  comprobar("POST /api/fs/read existe y vive en do_POST", iReadPost > iPost && iReadPost < puente.indexOf('if parsed.path == "/api/fs/delete":', iPost), String(iReadPost));
  comprobar("POST /api/fs/list existe y vive en do_POST", iListPost > iPost && iListPost < puente.indexOf('if parsed.path == "/api/fs/write":', iPost), String(iListPost));
  comprobar("los dos leen `path` del cuerpo JSON y conservan cursores", contrato.post);
  comprobar("GET no se rompió (compatibilidad con query string)", contrato.get && contrato.auth);
  // `self._op_*` cuenta SOLO llamadas: la definición (`def _op_fs_read`) no lleva `self.`
  // y contarla daba 3, que es el número que hacía fallar la valla contra el código correcto.
  comprobar("las dos vías usan los MISMOS _op_* (no hay reimplementación)", (puente.match(/self\._op_fs_read\(/g) || []).length === 2 && (puente.match(/self\._op_fs_list\(/g) || []).length === 2);
  comprobar("el 404 del final sigue estando (una ruta desconocida no se finge)", /self\._send_json\(404, \{"error": f"Ruta no encontrada: \{self\.path\}"\}\)/.test(puente));
  comprobar("do_GET y do_POST siguen separados y en ese orden", iGet > 0 && iPost > iGet);
}

seccion("5 · La IDE sigue llamando por POST (el contrato que causó el 404)");
{
  comprobar("bridgeFetch manda POST en cuanto hay cuerpo", /method:\s*o\.body !== undefined \? ['"]POST['"] : ['"]GET['"]/.test(fs.readFileSync(path.join(RAIZ,"server","puenteCliente.ts"),"utf8")));
  const inicio=servidor.indexOf('       case "pc_read_file": {');
  const fin=servidor.indexOf('       case "pc_delete": {',inicio);
  const codigo=transformSync('async function llamada(name,args){switch(name){'+servidor.slice(inicio,fin)+'}}',{loader:'ts',target:'es2022'}).code;
  const llamadas:Array<{ruta:string;body:any}>=[];
  const ejecutar=new Function('bridgeFetch','argumentosLecturaR29','lecturaPCCloudR29','turnoPCerebro',codigo+'return llamada;')(
   async(ruta:string,body:any)=>{llamadas.push({ruta,body});return {ok:true};},argumentosLecturaR29,()=>true,()=>({proveedor:'zai'}));
  await ejecutar('pc_read_file',{path:'a.txt',offset:2,max_chars:3});await ejecutar('pc_list_dir',{path:'carpeta'});
  comprobar("y las llamadas de leer/listar llevan cuerpo",llamadas.length===2 && llamadas[0].ruta==='/api/fs/read' && llamadas[0].body.path==='a.txt' && llamadas[0].body.offset===2 && llamadas[0].body.max_chars===3 && llamadas[1].ruta==='/api/fs/list' && llamadas[1].body.path==='carpeta');
}

console.log(`\n═══ atascoSandbox: ${correctas} correctas · ${fallidas} fallidas ═══\n`);
if (fallidas > 0) process.exit(1);
