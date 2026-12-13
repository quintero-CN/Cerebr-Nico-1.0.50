import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {CATALOGO_ESQUELETOS} from '../src/engine/catalogoEsqueletosR46';
import {componerEsqueleto,resolverDependencias,revisarReferencias,inferirEsqueletos,contextoEsqueletosR46} from '../src/engine/compositorEsqueletosR46';
import {CONTROL_PC,BUCLE_JUEGO,FORMULARIO_APP} from '../src/engine/plantillasMotorR45';
import {registrarEsqueletosR46,ejecutarEsqueletoTool} from '../server/esqueletosR46';
import {getToolSpec} from '../src/engine/toolRegistry';
import {seleccionarEditorR12} from '../server/editorInternoR12';
let correctas=0,fallidas=0;const c=(s:string,v:boolean)=>{v?correctas++:fallidas++;console.log((v?'PASS ':'FAIL ')+s);};
const tmp=fs.mkdtempSync(path.join(process.cwd(),'temp','r46-suite-'));
try{
 c('catálogo 42 con IDs únicos',CATALOGO_ESQUELETOS.length===42&&new Set(CATALOGO_ESQUELETOS.map(e=>e.id)).size===42);
 c('15 juegos / 18 apps / 9 huesos',CATALOGO_ESQUELETOS.filter(e=>e.tipo==='juego').length===15&&CATALOGO_ESQUELETOS.filter(e=>e.tipo==='app').length===18&&CATALOGO_ESQUELETOS.filter(e=>e.tipo==='base').length===9);
 const fuentes=new Set(CATALOGO_ESQUELETOS.flatMap(e=>e.archivos.map(a=>a.contenido)));const bytes=[...fuentes].reduce((n,s)=>n+Buffer.byteLength(s),0);const base=Buffer.byteLength(CONTROL_PC+BUCLE_JUEGO+FORMULARIO_APP);c('contenido único supera tres veces R45',bytes>=base*3);console.log('CONTENIDO ÚNICO',bytes,'BASE R45',base);
 for(const e of CATALOGO_ESQUELETOS){const r=componerEsqueleto({ids:[e.id],titulo:'Título "seguro"',clave:'r46-'+e.id});c(e.id+' se compone sin imports rotos',r.ok&&revisarReferencias(r.archivos!).length===0);c(e.id+' tiene contratos y pruebas',e.contratos.length>0&&e.pruebas.length>0);if(e.tipo!=='base'){c(e.id+' sin marcadores y con main',r.pendientes?.length===0&&r.archivos?.some(a=>a.ruta==='src/main.js'));const dir=path.join(tmp,e.id);fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');for(const a of r.archivos!){const f=path.join(dir,a.ruta);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,a.contenido);}const mod=await import(pathToFileURL(path.join(dir,'src/main.js')).href);c(e.id+' entry importa de verdad',typeof mod.iniciar==='function');}}
 c('ciclo rechazado',(()=>{try{resolverDependencias(['a'],[{id:'a',requiere:['a']} as any]);return false;}catch{return true;}})());
 c('desconocido no se inventa',!componerEsqueleto({ids:['inventada']}).ok);c('dos raíces en conflicto se rechazan',!componerEsqueleto({ids:['app-crud','juego-pong']}).ok);
 c('marca personalización pendiente',componerEsqueleto({ids:['app-crud']}).pendientes?.length===2);
 c('texto con comillas queda seguro en JSON',componerEsqueleto({ids:['app-crud'],titulo:'" < >',clave:'x'}).archivos?.find(a=>a.ruta==='src/config.js')?.contenido.includes('\\"'));
 c('inferencia juego carreras',inferirEsqueletos('juego de carreras')[0]==='juego-carreras');c('inferencia inventario',inferirEsqueletos('app de inventario')[0]==='app-inventario');
 c('no contamina saludo',contextoEsqueletosR46('hola')==='');
 const dir=path.join(tmp,'app-inventario');const guard=await import(pathToFileURL(path.join(dir,'src/base/guardado.js')).href);const repoMod=await import(pathToFileURL(path.join(dir,'src/app/repositorio.js')).href);const dominio=await import(pathToFileURL(path.join(dir,'src/app/dominio.js')).href);const cfg=(await import(pathToFileURL(path.join(dir,'src/config.js')).href)).CONFIG;
 let datos=new Map<string,string>(),falla=false;const storage={getItem:(k:string)=>datos.get(k)||null,setItem:(k:string,v:string)=>{if(falla)throw Error('cuota');datos.set(k,v);}};
 const store=guard.crearGuardado({clave:'test',storage,validar:Array.isArray});const repo=repoMod.crearRepositorio({guardado:store,validar:(d:any,f:any,id:any)=>dominio.validarRegistro(d,f,id,cfg)});
 c('inventario valida números negativos',!repo.guardar({codigo:'A',producto:'X',stock:'-1',precio:'1'}).ok);
 c('inventario guarda válido',repo.guardar({codigo:'A',producto:'X',stock:'2',precio:'1.25'}).ok);
 c('inventario código único',!repo.guardar({codigo:'A',producto:'Y',stock:'1',precio:'1'}).ok);
 c('valor inventario calculado',dominio.calcularIndicadores(repo.listar(),cfg)['Valor de existencias']===2.5);
 falla=true;try{repo.guardar({codigo:'B',producto:'Y',stock:'1',precio:'1'});}catch{}c('cuota no muta datos',repo.listar().length===1);falla=false;
 c('CSV neutraliza fórmula incluso espacio',dominio.exportarCsv([{codigo:' =SUM(A1)'}],[{nombre:'codigo',etiqueta:'código'}]).includes("' =SUM"));
 c('reservas bloquean duplicados',Object.keys(dominio.validarRegistro({cliente:'A',recurso:'Sala',fecha:'2026-12-09',estado:'confirmada'},[{id:'x',recurso:'Sala',fecha:'2026-12-09',estado:'confirmada'}],undefined,{tipo:'reservas',campos:[{nombre:'cliente',requerido:true},{nombre:'recurso',requerido:true},{nombre:'fecha',tipo:'date',requerido:true},{nombre:'estado',opciones:['confirmada','cancelada']}]})).includes('fecha'));
 const snakeDir=path.join(tmp,'juego-serpiente');const simMod=await import(pathToFileURL(path.join(snakeDir,'src/juego/simulacion.js')).href);const gameCfg=(await import(pathToFileURL(path.join(snakeDir,'src/config.js')).href)).CONFIG;const sim=simMod.crearSimulacion(gameCfg);for(let i=0;i<100;i++)sim.paso(.12,{x:0,y:0,pulsados:{}});c('serpiente termina al chocar pared',sim.estado.fin);
 const batalla=simMod.crearSimulacion({...gameCfg,modo:'batalla',dano:25});for(let i=0;i<4;i++)batalla.paso(.01,{x:0,y:0,pulsados:{accion:true}});c('batalla tiene victoria por daño',batalla.estado.fin&&batalla.estado.ganado);
 registrarEsqueletosR46();c('tool registrado',!!getToolSpec('componer_esqueleto'));c('tool compone real',JSON.parse(ejecutarEsqueletoTool({pedido:'app de inventario',titulo:'Stock',clave:'x'})).ok);
 c('carril interno admite compositor',seleccionarEditorR12(['set_plan','update_task','write_file','read_file','componer_esqueleto'].map(name=>({function:{name}}))).some(t=>t.function.name==='componer_esqueleto'));
 const servidor=fs.readFileSync('server.ts','utf8');c('registro despacho y default conectados',servidor.includes('registrarEsqueletosR46();')&&servidor.includes('if (name === "componer_esqueleto")')&&servidor.includes('consolidatedSystemInstruction += contextoEsqueletosR46'));
}catch(e){fallidas++;console.error(e);}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log(`RESULTADO: ${correctas} correctas · ${fallidas} fallidas`);if(fallidas)process.exitCode=1;
