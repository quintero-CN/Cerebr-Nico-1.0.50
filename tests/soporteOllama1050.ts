import {incorporarAclaracionesR10} from "../server/aclaracionesR10";
import {GuardLecturasFallidasR11} from "../src/engine/guardiaTrabajoR11";
import {heredarCatalogoLocal,esConsultaEsquemaLocal,activarEsquemaLocal} from "../server/catalogoProgresivoLocal";
import { validarRespuestaLocal } from "../server/salidaLocal";
import { puntoSeguroLocal } from "../server/inferenciaLocal";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {transform} from 'esbuild';
import {normalizarRespuestaOllama,herramientasConPlan,ProgresoOllama} from '../server/protocoloOllama';
import {resultadoHojaCorrecto,planGuardado,hayHoja,motivoHoja,restaurarPlanEnMesa} from '../server/hojaRutaPersistente';
import {notaContinuidad} from '../server/continuidadPlan';
import {firmaArgsOllama} from '../server/firmaArgsOllama';
import {anotarRepeticion,REPETICION_SIN_VER,UMBRAL_REPETICION,TOPE_INTERVENCIONES,parsearArgsConEstado,directivaRepeticion,cierrePorLazoAgotado} from '../src/engine/cicloHerramientasOpenAICompat';
import {nuevoEstadoLectura,evaluarLectura,registrarEscrituraLectura} from '../src/engine/repeticionLectura';
import {nuevoContextoBucle,abrirTurnoBucle,registrarPaso,evaluarContextoBucle} from '../src/engine/contextoBucle';
// R19-COLGADO: este banco evalúa el cuerpo REAL del bucle de agente. Cuando R15
// le puso perfil medido al tope de pasos, `getProfile` pasó a ser una pieza más
// del camino: sin inyectarla, el banco se pone rojo por su propia lista de deps
// y no por el motor. Igual con `console.info`, que el bucle usa para dejar rastro.
import {getModelProfile} from '../src/engine/modelTiers';
const source=fs.readFileSync('server.ts','utf8');const a=source.indexOf('async function cuerpoBucleAgente('),b=source.indexOf('\n/**\n * Lazy initialization',a);
const {code}=await transform(source.slice(a,b),{loader:'ts',target:'es2022'});
export async function simular(nombre:string,argsList:any[],falla=false,mutada=false,overrides:any={}){
 let peticiones=0;const ejecutadas:any[]=[];const eventos:any[]=[];const transcripts:any[]=[];
 const noop=()=>{};
 const deps:any={incorporarAclaracionesR10,GuardLecturasFallidasR11,turnoPCerebro:()=>undefined,esPedidoAccionNativo:()=>false,heredarCatalogoLocal,esConsultaEsquemaLocal,activarEsquemaLocal,validarRespuestaLocal,puntoSeguroLocal,normalizarRespuestaOllama,herramientasConPlan,ProgresoOllama,resultadoHojaCorrecto,planGuardado,hayHoja,motivoHoja,restaurarPlanEnMesa,notaContinuidad,AGENT_TOOLS:[],firmaArgsOllama,parsearArgsConEstado,anotarRepeticion,REPETICION_SIN_VER,UMBRAL_REPETICION,TOPE_INTERVENCIONES,directivaRepeticion,cierrePorLazoAgotado,nuevoEstadoLectura,evaluarLectura,registrarEscrituraLectura,abrirTurnoBucle,registrarPaso,evaluarContextoBucle,
 learnFromToolFailure:noop,contextoDeclaradoDeOllama:async()=>null,PASOS_BASE:32,PASOS_TOPE:96,
 executeToolCall:async(n:string,args:any)=>{ejecutadas.push({n,args});return JSON.stringify({ok:true,content:'contenido '+(args.path||args.command||'')});},
 guardiaDelHilo:()=>nuevoContextoBucle(),abrirTurnoPropuestas:noop,ventanillaSesion:{},abrirTurno:noop,nuevoVigilanteArgs:()=>({seguidos:0}),crearRegistroAuditoria:()=>({}),manifiestoObraVivoQf:null,UMBRAL_SIN_HERRAMIENTAS:3,
 callOllamaNonStreaming:async(_u:any,_m:any,m:any)=>{transcripts.push(structuredClone(m));const i=peticiones++;if(falla&&i===1)return null;return {message:i<argsList.length?{tool_calls:[{function:{name:nombre,arguments:argsList[i]}}]}:{content:'Respuesta final'}};},
 compactToolResult:(_n:string,result:string)=>({output:result}),esHerramientaDeObra:()=>false,
 fiscalizar:()=>null,parteMatrizPanel:()=>null,pareceTareaPesada:()=>false,
 estadoContrato:noop,estadoEvidencias:noop,actaDelTurno:noop,
 decidirBucle:()=>({accion:'cerrar',informe:'fin'}),registrarDecisionAuditoria:noop,huboReparacion:()=>false,
 publicarPlanDePalabras:()=>null,operacionQf:null,
 registrarObra:noop,actualizarPlanDesdeHerramienta:noop,registrarPlanTurno:noop,tareasPendientes:()=>[],techoDePasos:()=>32,
 empezarPasoVivo:noop,terminarPasoVivo:noop,anotarVivo:noop,
 esRechazoReescrituraIdentica:()=>false,registrarFalloArgs:()=>({justoAlCruzarlo:false}),notificarExitoTrasFallo:noop,
 cierreDeObra:()=>'',registrarHuecosConocidos:noop,huecosDeCerteza:()=>[],cerrarTurnoQf:async()=>null,informeHonesto:()=>'',
 getProfile:(m:any)=>getModelProfile(String(m),8),console:{log:noop,info:noop,warn:noop},globalThis,Date,Map,Set,JSON};
 Object.assign(deps,overrides);
 const run=new Function(...Object.keys(deps),(mutada ? code.replace("`${fnName}:${argsCanonicosO}`", "`${fnName}:${tc.function?.arguments || \"\"}`") : code)+'\nreturn cuerpoBucleAgente;')(...Object.values(deps));
 const texto=await run('https://ollama.com','modelo-prueba',[{role:'user',content:'crear proyecto'}],.4,()=>false,(e:any)=>eventos.push(e),overrides.herramientasIniciales||[]);
 return {ejecutadas,eventos,texto,peticiones,transcripts};
}
