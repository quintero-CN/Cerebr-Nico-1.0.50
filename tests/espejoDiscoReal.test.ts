/** PC 1.0.50: handlers fs REALES extraídos del servidor, HTTP y disco reales.
 * Se inyectan autorización y Quirófano: NO prueba ACL, arranque completo ni juicio QF.
 * Entrada hostil: raíz obsoleta, traversal, listado incompleto y lectura en carrera.
 */
import {pedirHttpLocal} from './helpers/httpLocalAislado';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import express from 'express';
import {transform} from 'esbuild';
import * as espejo from '../src/engine/espejoSync';
import {resolverRutaDeObra} from '../src/engine/raizDeObra';
import {registrarBorradoObra} from '../server/borradoObra';
import {listarArbolObra} from '../server/arbolObra';
import {esMateriaDelMotor} from '../src/engine/materiaEditor';
import {reconciliarDiscoEditor} from '../src/utils/espejoEditorObra';
import {guardFileProfundo,guardYSanear} from '../src/engine/syntaxGuard';
import {findMissingImports,buildStubs,describeMissingImports} from '../src/engine/importChecker';
import {cedeElLazo} from '../src/engine/sandboxTregua';
import type {WorkspaceFile} from '../src/types';

let ok=0;const ck=(n:string,c:unknown)=>{assert(c,n);ok++;console.log('PASS '+n);};
const base=fs.mkdtempSync(path.join(process.cwd(),'temp','cn-espejo-real-'));
const datos=path.join(base,'datos'),A=path.join(datos,'obra-a'),B=path.join(datos,'obra-b');
fs.mkdirSync(A,{recursive:true});fs.mkdirSync(B,{recursive:true});
let actual=A,cambiarEnGuard=false,guardCalls=0;
let liberarGuard: (()=>void)|null=null,guardBloqueado=false;
const contenidoA='<!doctype html><html><head><title>Obra A</title></head><body><h1>Obra A</h1></body></html>';
const contenidoB=contenidoA.replaceAll('Obra A','Obra B');
fs.writeFileSync(path.join(B,'index.html'),contenidoB);
fs.writeFileSync(path.join(A,'manual.txt'),'ARCHIVO DEL USUARIO');
const origen=fs.readFileSync(path.resolve('server.ts'),'utf8');
const inicio=origen.indexOf('function esArchivoCriticoParaArrancar(');
const fin=origen.indexOf('// ============================================================\n// StreamContext vive',inicio);
assert(inicio>=0&&fin>inicio,'No se encontró el bloque real de handlers');
const bloque=origen.slice(inicio,fin);
const app=express();app.use(express.json());
const deps:Record<string,unknown>={app,fs,path,registrarBorradoObra,esMateriaDelMotor,PROJECT_ROOT:datos,resolverRutaDeObra,listarArbolObra,...espejo,
 otraObraAbierta:()=>actual,
 resolveSafePath:(rel:string)=>{if(!actual||actual===datos)throw new Error('No hay carpeta de proyecto confirmada');return resolverRutaDeObra({rel,raizProyecto:datos,vinculada:actual}).abs;},
 sandboxAuthorized:(req:express.Request)=>req.headers['x-prueba']==='autorizado',
 puedeContestar:(res:express.Response)=>!res.headersSent,
 guardFileProfundo:async(...args:any[])=>{guardCalls++;if(args[0]==="bloqueo.txt"){guardBloqueado=true;await new Promise<void>(r=>liberarGuard=r);}if(cambiarEnGuard){actual=B;cambiarEnGuard=false;}return (guardFileProfundo as any)(...args);},
 guardYSanear,PARSER_ESBUILD:(codigo:string,opts:any)=>transform(codigo,{...opts,target:'es2022',tsconfigRaw:{}}),
 abrirOperacionQf:()=>({}),juzgarEscrituraQf:()=>({bloqueada:false,diag:null}),anotarCirugia:()=>{},cerrarTurnoQf:async()=>null,
 learnFromToolFailure:()=>{},findMissingImports,buildStubs,describeMissingImports,cedeElLazo};
const {code}=await transform(bloque,{loader:'ts',target:'es2022'});
new Function(...Object.keys(deps),code)(...Object.values(deps));
const server=await new Promise<any>(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
const url=`http://127.0.0.1:${server.address().port}`;
// R59: no reutilizar sockets de fetch global entre handlers con escrituras lentas.
const pedir=(p:string,body?:unknown,autorizado=true)=>pedirHttpLocal(url+p,body,autorizado);
const sync=(root:string,files:any[])=>pedir('/api/fs/sync',{expectedRoot:root,files});
const inventario=()=>{
 const out:Record<string,string>={};const walk=(d:string)=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.isFile())out[path.relative(base,p)]=crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');}};walk(base);return JSON.stringify(out);
};
const wf=(p:string,content:string,modified=false):WorkspaceFile=>({id:'disk-'+p,path:p,name:p,content,modified,arbol:'sandbox'});
try{
 let r=await pedir('/api/fs/tree',undefined,false);ck('árbol deniega petición no autorizada',r.status===401);
 r=await pedir('/api/fs/read?path=index.html',undefined,false);ck('lectura deniega petición no autorizada',r.status===401);
 const antesAuth=inventario();r=await pedir('/api/fs/sync',{files:[{path:'intruso.txt',content:'intruso'}]},false);ck('sync no autorizado no toca disco',r.status===401&&inventario()===antesAuth);
 r=await sync(A,[{path:'index.html',content:contenidoA},{path:'script.js',content:'const auto = true;'}]);let d:any=await r.json();ck('handler real escribe lote válido en A',r.ok&&d.ok&&d.written===2&&d.root===A);
 ck('B no recibe archivos ni contenido de A',fs.readFileSync(path.join(B,'index.html'),'utf8')===contenidoB&&!fs.existsSync(path.join(B,'script.js')));
 const pedirJSON=async(p:string)=>{const r=await pedir(p);const txt=await r.text();assert(r.headers.get('content-type')?.includes('application/json'),`HTTP ${r.status} ${p}: ${txt.slice(0,500)}`);return JSON.parse(txt);};
 let tree:any=await pedirJSON('/api/fs/tree');ck('árbol real excluye manifiesto e incluye archivo ajeno',tree.completo&&tree.root===A&&tree.files.join(',')==='index.html,manual.txt,script.js');
 let editor=[wf('index.html',contenidoA),wf('script.js','const auto = true;'),wf('manual.txt','ARCHIVO DEL USUARIO')];let conocidos=new Set(tree.files as string[]);
 fs.unlinkSync(path.join(A,'script.js'));
 tree=await pedirJSON('/api/fs/tree');let leidos:WorkspaceFile[]=[];
 for(const p of tree.files){const x:any=await (await pedir('/api/fs/read?path='+encodeURIComponent(p)+'&expectedRoot='+encodeURIComponent(A))).json();leidos.push(wf(p,x.content));}
 let rec=reconciliarDiscoEditor(editor,leidos,conocidos,tree.completo);ck('borrado real retira buffer limpio conocido',!rec.files.some(f=>f.path==='script.js')&&rec.retirados.includes('script.js'));
 editor[1]={...editor[1],content:'const local = 99;',modified:true};rec=reconciliarDiscoEditor(editor,leidos,conocidos,true);ck('borrado real conserva buffer sucio y avisa',rec.files.some(f=>f.path==='script.js'&&f.modified&&f.content==='const local = 99;')&&rec.conflictos.includes('script.js'));
 rec=reconciliarDiscoEditor(editor,leidos,conocidos,false);ck('inventario incompleto no retira ni pierde propiedad',rec.retirados.length===0&&rec.conocidos.has('script.js'));
 const antesCambio=inventario();actual=B;const antesGuard=guardCalls;
 r=await sync(A,[{path:'index.html',content:contenidoA}]);ck('raíz obsoleta devuelve 409 antes del guard y sin mutación',r.status===409&&guardCalls===antesGuard&&inventario()===antesCambio);
 r=await pedir('/api/fs/read?path=index.html&expectedRoot='+encodeURIComponent(A));ck('lectura con raíz obsoleta devuelve 409',r.status===409);
 r=await sync(B,[{path:'index.html',content:contenidoB},{path:'nuevo.css',content:'body { color: blue; }'}]);d=await r.json();ck('sync B acepta su propia raíz y archivo nuevo',r.ok&&d.ok&&d.root===B&&fs.existsSync(path.join(B,'nuevo.css')));
 ck('manifiestos separados no retiran manual ni index de A',fs.existsSync(path.join(A,espejo.MANIFESTO_DIR,espejo.MANIFESTO_FILE))&&fs.existsSync(path.join(B,espejo.MANIFESTO_DIR,espejo.MANIFESTO_FILE))&&fs.readFileSync(path.join(A,'index.html'),'utf8')===contenidoA&&fs.readFileSync(path.join(A,'manual.txt'),'utf8')==='ARCHIVO DEL USUARIO');
 const antesEscape=inventario();r=await sync(B,[{path:'../../fuera.txt',content:'ESCAPE'}]);ck('ruta hostil se rechaza sin escribir fuera',r.status===500&&inventario()===antesEscape);
 r=await sync(B,[{path:'index.html',content:contenidoB}]);d=await r.json();ck('lote parcial conserva archivo propio de B ausente y archivo ajeno de A',r.ok&&d.ok&&d.retirados.length===0&&fs.existsSync(path.join(B,'nuevo.css'))&&fs.existsSync(path.join(A,'manual.txt')));
 actual=A;cambiarEnGuard=true;r=await sync(A,[{path:'index.html',content:contenidoA},{path:'carrera.txt',content:'SOLO A'}]);d=await r.json();ck('cambio durante await no redirige lote aceptado de A a B',r.ok&&d.ok&&d.root===A&&actual===B&&fs.readFileSync(path.join(A,'carrera.txt'),'utf8')==='SOLO A'&&!fs.existsSync(path.join(B,'carrera.txt')));
 r=await pedir('/api/fs/read?path=carrera.txt&expectedRoot='+encodeURIComponent(A));ck('lector posterior detecta cambio de raíz',r.status===409);
 actual=A;r=await sync(A,[{path:'index.html',content:contenidoA},{path:'carrera.txt',content:'SOLO A'}]);d=await r.json();ck('sync idéntico informa no-op sin reescritura',r.ok&&d.ok&&d.written===0&&d.unchanged===2);
 // Sesión vieja: estado no se escribe ni pasa por Quirófano, ni se retira por manifiesto antiguo.
 actual=A;const cerebral=path.join(A,'cerebro','temas','a.md');fs.mkdirSync(path.dirname(cerebral),{recursive:true});fs.writeFileSync(cerebral,'BASE INTACTA');
 const gAntes=guardCalls;r=await sync(A,[{path:'cerebro/temas/a.md',content:'NO PISAR'},{path:'.cerebro-db/intruso.json',content:'{}'},{path:'index.html',content:contenidoA}]);d=await r.json();
 ck('sync filtra materia motor antes del guard',r.ok&&d.ok&&guardCalls===gAntes+1&&fs.readFileSync(cerebral,'utf8')==='BASE INTACTA'&&!fs.existsSync(path.join(A,'.cerebro-db','intruso.json')));
 ck('árbol no incluye cerebro tras sync',!listarArbolObra(rel=>path.resolve(A,rel)).files.some(p=>p.startsWith('cerebro/')));
 const viejo=espejo.registrarSync(espejo.crearManifiesto(),[{path:'cerebro/temas/a.md',content:'BASE INTACTA'},{path:'index.html',content:contenidoA}]).manifesto;
 fs.writeFileSync(path.join(A,espejo.MANIFESTO_DIR,espejo.MANIFESTO_FILE),espejo.serializarManifiesto(viejo));
 r=await sync(A,[{path:'index.html',content:contenidoA}]);d=await r.json();
 ck('manifiesto viejo no retira archivos del motor',r.ok&&d.ok&&fs.readFileSync(cerebral,'utf8')==='BASE INTACTA'&&!d.retirados.includes('cerebro/temas/a.md'));

 // R52: reproducción de pérdida por lote parcial, sin usar código del juego.
 actual=A;
 const masivo=Array.from({length:260},(_,i)=>({path:`lote/archivo-${i}.txt`,content:`CONTENIDO-${i}`}));
 r=await sync(A,masivo);d=await r.json();ck('lote inicial de 260 archivos queda en disco',r.ok&&d.ok&&d.written===260);
 r=await sync(A,masivo.slice(0,9));d=await r.json();ck('260 a 9 no retira 251 archivos',r.ok&&d.ok&&d.retirados.length===0&&masivo.every(f=>fs.readFileSync(path.join(A,f.path),'utf8')===f.content));
 const mActual=espejo.parsearManifiesto(fs.readFileSync(path.join(A,espejo.MANIFESTO_DIR,espejo.MANIFESTO_FILE),'utf8'))!;
 ck('manifiesto conserva propiedad de los 260 después del lote parcial',masivo.every(f=>mActual.propietarios[f.path]===espejo.huella(f.content)));
 const baseHash=espejo.huella('CONTENIDO-0');fs.writeFileSync(path.join(A,'lote/archivo-0.txt'),'CAMBIO EXTERNO');
 const snapshotConflicto=inventario();
 r=await pedir('/api/fs/sync',{expectedRoot:A,files:[{path:'lote/archivo-0.txt',content:'CAMBIO EDITOR',baseHash},{path:'no-debe-escribirse.txt',content:'NO'}]});d=await r.json();
 ck('base obsoleta rechaza todo el lote antes de escribir, conservando disco',r.status===409&&d.conflictos.includes('lote/archivo-0.txt')&&inventario()===snapshotConflicto);
 r=await pedir('/api/fs/sync',{expectedRoot:A,files:[{path:'lote/archivo-0.txt',content:'CAMBIO EXTERNO',baseHash}]});d=await r.json();
 ck('contenido ya idéntico no se convierte en falso conflicto',r.ok&&d.ok&&d.unchanged===1);
 const sucio=wf('lote/archivo-0.txt','CAMBIO EDITOR',true);sucio.diskHash=baseHash;
 const externo=wf(sucio.path,'CAMBIO EXTERNO');externo.diskHash=espejo.huella(externo.content);
 const mezcla=reconciliarDiscoEditor([sucio],[externo],new Set([sucio.path]),true);
 ck('reconciliación preserva buffer sucio y base anterior, no autoriza sobrescribir disco',mezcla.files[0].content==='CAMBIO EDITOR'&&mezcla.files[0].diskHash===baseHash&&mezcla.conflictos.includes(sucio.path));
 const vacio=reconciliarDiscoEditor([], [externo], new Set(),true);
 ck('editor vacío incorpora un archivo real de carpeta',vacio.files.length===1&&vacio.files[0].diskHash===externo.diskHash);
 fs.writeFileSync(path.join(A,'imagen.png'),Buffer.from([0,255,128,3]));
 const arbolBinario=listarArbolObra(rel=>path.resolve(A,rel));
 ck('árbol incluye binario y tamaño sin convertir sus bytes',arbolBinario.files.includes('imagen.png')&&arbolBinario.fileSizes['imagen.png']===4);
 const ui=fs.readFileSync(path.resolve('src/App.tsx'),'utf8');
 const inicioPoll=ui.indexOf('const pullAutomaticoRef'),finPoll=ui.indexOf('}, []);',inicioPoll);const poll=ui.slice(inicioPoll,finPoll);
 ck('poll del disco no exige editor poblado ni pausa por streaming',!poll.includes('workspaceFilesRef.current.length === 0')&&!poll.includes('isStreamingRef.current')&&poll.includes('queueMicrotask'));
 ck('binarios no entran al payload de escritura y llevan bandera de solo lectura',ui.includes('!f.isBinary && (f.modified || !f.diskHash)')&&ui.includes('isBinary:true,isReadOnly:true'));
 ck('preview recoge disco antes de sincronizar cambios del editor',ui.indexOf('await pullFromDisk(true, true);',ui.indexOf('prepararPreviewEditorRef.current ='))<ui.indexOf('await syncToDisk(true, true);',ui.indexOf('prepararPreviewEditorRef.current =')));
 // R52: la omisión no borra; una orden explícita sí, con respaldo.
 const antesDeleteAuth=inventario();r=await pedir('/api/fs/borrar-archivo',{expectedRoot:A,path:'imagen.png',confirmar:'imagen.png'},false);
 ck('borrado no autorizado no toca disco',r.status===401&&inventario()===antesDeleteAuth);
 r=await pedir('/api/fs/borrar-archivo',{expectedRoot:B,path:'imagen.png',confirmar:'imagen.png'});
 ck('borrado con raíz obsoleta conserva archivo',r.status===409&&fs.existsSync(path.join(A,'imagen.png')));
 r=await pedir('/api/fs/borrar-archivo',{expectedRoot:A,path:'imagen.png'});
 ck('borrado requiere confirmación explícita de la ruta',r.status===400&&fs.existsSync(path.join(A,'imagen.png')));
 r=await pedir('/api/fs/borrar-archivo',{expectedRoot:A,path:'imagen.png',confirmar:'imagen.png'});d=await r.json();const token=d.respaldo;
 ck('borrado explícito conserva bytes binarios en respaldo verificado',r.ok&&d.ok&&!fs.existsSync(path.join(A,'imagen.png'))&&fs.readFileSync(path.join(A,'.cn-sync/respaldo-borrados',token,'contenido')).equals(Buffer.from([0,255,128,3])));
 r=await pedir('/api/fs/restaurar-borrado',{expectedRoot:A,respaldo:token});d=await r.json();
 ck('restauración recupera exactamente los bytes originales',r.ok&&d.ok&&fs.readFileSync(path.join(A,'imagen.png')).equals(Buffer.from([0,255,128,3])));
 r=await pedir('/api/fs/restaurar-borrado',{expectedRoot:A,respaldo:token});
 ck('restauración no pisa archivo que ya existe',r.status===409);
 const primera=sync(A,[{path:'bloqueo.txt',content:'PRIMERA'}]);
 for(let i=0;!guardBloqueado&&i<100;i++)await new Promise(r=>setTimeout(r,5));assert(guardBloqueado);
 r=await sync(A,[{path:'no-concurrente.txt',content:'SEGUNDA'}]);
 ck('segunda escritura en misma raíz se rechaza mientras la primera valida',r.status===409&&!fs.existsSync(path.join(A,'no-concurrente.txt')));
 liberarGuard!();r=await primera;d=await r.json();
 ck('la primera escritura termina y libera el bloqueo de raíz',r.ok&&d.ok&&fs.readFileSync(path.join(A,'bloqueo.txt'),'utf8')==='PRIMERA');
 r=await sync(A,[{path:'despues.txt',content:'TERCERA'}]);d=await r.json();ck('escritura posterior funciona tras liberar el bloqueo',r.ok&&d.ok&&fs.existsSync(path.join(A,'despues.txt')));
 const antesSinObra=inventario();actual='';r=await pedir('/api/fs/tree');d=await r.json();ck('sin obra devuelve JSON vacío sin heredar A ni B',r.ok&&d.sinObra&&d.files.length===0&&inventario()===antesSinObra);
 actual=datos;r=await pedir('/api/fs/tree');d=await r.json();ck('raíz datos rechazada como obra sin excepción HTML',r.status===409&&!d.ok&&inventario()===antesSinObra);
 ck('catálogo declara esta suite de disco real',fs.readFileSync(path.resolve('scripts/validar.mjs'),'utf8').includes('tests/espejoDiscoReal.test.ts'));
 console.log(`RESULTADO FINAL espejoDiscoReal: ${ok} correctas · 0 fallos`);
}finally{await new Promise<void>(resolve=>server.close(()=>resolve()));fs.rmSync(base,{recursive:true,force:true});}
