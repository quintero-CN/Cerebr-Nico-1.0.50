import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require=createRequire(import.meta.url);
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esbuild=require('esbuild');
function leer(f){return fs.readFileSync(path.join(base,f),'utf8').replace(/\r\n/g,'\n');}
function modulo(f){const m={exports:{}};vm.runInNewContext(esbuild.transformSync(leer(f),{loader:'ts',format:'cjs'}).code,{module:m,exports:m.exports,Date,Math,JSON,Map,Set,Number,String,Array});return m.exports;}
const st=modulo('src/utils/chatStorage.ts'),ph=modulo('src/engine/persistenciaHibrida.ts'),app=leer('src/App.tsx');
function handler(name,end,env){const start=app.indexOf('  const '+name+' =');assert(start>=0);const raw=app.slice(start,app.indexOf(end,start));const code=esbuild.transformSync(raw+'\n globalThis.ejecutar='+name+';',{loader:'ts'}).code;const ctx=vm.createContext({...env,Date,Math,JSON});vm.runInContext(code,ctx);return ctx.ejecutar;}
const mensajes=[{id:'u1',role:'user',content:'hola',timestamp:1000},{id:'a1',role:'assistant',content:'respuesta',timestamp:2000}];
function fixture(){let state={chats:[{id:'c1',title:'Viejo',createdAt:1000,updatedAt:2000,messages:mensajes}],titulo:'Viejo',mensajes,memoria:{}};const env={savedChats:state.chats,messagesRef:{current:mensajes},setSavedChats:x=>state.chats=typeof x==='function'?x(state.chats):x,setActiveChatTitle:x=>state.titulo=x,archivarSinDuplicar:st.archivarSinDuplicar};return {state,env};}
let ok=0,fallos=0;
function test(n,fn){try{fn();ok++;console.log('PASS '+n);}catch(e){fallos++;console.log('FAIL '+n+' — '+e.message.split('\n')[0]);}}
test('Guardar título aumenta revisión del chat',()=>{const {state,env}=fixture();handler('handleRenameChat','\n  const handleRenameActiveChat',env)('c1','Nuevo');assert(state.chats[0].updatedAt>2000);});
test('Renombrado sobrevive a fusión con copia de disco anterior',()=>{const {state,env}=fixture(),vieja=state.chats[0];handler('handleRenameChat','\n  const handleRenameActiveChat',env)('c1','Nuevo');assert.equal(ph.fusionarChatsGuardados(state.chats,[vieja])[0].title,'Nuevo');});
test('Renombrar guardado que está abierto sincroniza título activo',()=>{const {state,env}=fixture();handler('handleRenameChat','\n  const handleRenameActiveChat',env)('c1','Nuevo');assert.equal(state.titulo,'Nuevo');});
test('Renombrar activo actualiza también copia guardada',()=>{const {state,env}=fixture();handler('handleRenameActiveChat','\n  // Exportar sesión',env)('Nuevo');assert.equal(state.chats[0].title,'Nuevo');});
test('Archivar sin título explícito no pisa título manual',()=>{const {state}=fixture();state.chats[0].title='Manual';assert.equal(st.archivarSinDuplicar(state.chats,mensajes)[0].title,'Manual');});
test('Archivar tras renombrar aumenta revisión aunque no haya mensajes nuevos',()=>{const {state}=fixture();assert(st.archivarSinDuplicar(state.chats,mensajes,'Nuevo')[0].updatedAt>2000);});
test('Renombrar otro hilo no cambia título activo',()=>{const {state,env}=fixture();env.messagesRef={current:[{id:'otro',role:'user',content:'distinto',timestamp:3000}]};handler('handleRenameChat','\n  const handleRenameActiveChat',env)('c1','Otro');assert.equal(state.titulo,'Viejo');});
test('Descartar hilo retira todas sus copias y conserva otros',()=>{const {state}=fixture(),otro={...state.chats[0],id:'otro',messages:[{id:'u2',role:'user',content:'otro',timestamp:1000}]};const res=st.descartarHiloActual([...state.chats,{...state.chats[0],id:'duplicado'},otro],mensajes,5000);assert.equal(res.chats.length,1);assert.equal(res.chats[0].id,'otro');assert.equal(res.eliminados.length,2);});
test('Lápidas impiden que copia del servidor reaparezca',()=>{const {state}=fixture();const d=st.descartarHiloActual(state.chats,mensajes,5000);assert.equal(ph.fusionarChatsGuardados(d.chats,state.chats,d.eliminados).length,0);});
test('Archivar el mismo hilo dos veces no duplica',()=>{const {state}=fixture();assert.equal(st.archivarSinDuplicar(st.archivarSinDuplicar(state.chats,mensajes,'Manual'),mensajes,'Manual').length,1);});
test('Limpiar vacía mensajes y título y guarda descarte inmediato',()=>{const {state,env}=fixture();Object.assign(env,{descartarHiloActual:st.descartarHiloActual,fusionarEliminaciones:ph.fusionarEliminaciones,chatsEliminados:[],chatsDescartadosRef:{current:[]},setChatsEliminados:x=>state.eliminados=x,saveJSON:(k,v)=>state.memoria[k]=v,saveString:(k,v)=>state.memoria[k]=v,LS_KEYS:{SAVED_CHATS:'chats',CHATS_ELIMINADOS:'eliminados',MESSAGES:'mensajes',ACTIVE_CHAT_TITLE:'titulo'},fondosRef:{current:new Map()},colaPausadaRef:{current:false},desvincularRutasDeSesion:()=>Promise.resolve(),preparacionTrabajoRef:{current:null},errorPreparacionTrabajoRef:{current:null},window:{dispatchEvent:()=>{}},Event:class{constructor(t){this.type=t;}},streamerRef:{current:{abort:()=>{}}},carpetaVinculadaRef:{current:null},imagenesTurnoRef:{current:[]},relevoTurnoRef:{current:{}},relevoContinuacionRef:{current:null},setMessages:v=>state.mensajes=v,setTerminalLogs:()=>{},localStorage:{removeItem:()=>{}}});for(const k of ['setEstadoTrabajo','setIsStreaming','setCurrentStreamingText','setCarpetaVinculada','setPendingAttachments','setMessageQueue'])env[k]=()=>{};handler('handleClearSession','\n  // ============================================================',env)();assert.equal(state.mensajes.length,0);assert.equal(env.messagesRef.current.length,0);assert.equal(state.titulo,'');assert.equal(state.memoria.chats.length,0);assert.equal(state.memoria.eliminados.length,1);});
async function probarHidratacion(modo,cambio){
 const start=app.indexOf('  useEffect(() => {\n    void (async () => {\n      try {\n        '),end=app.indexOf('\n  }, []);',start);assert(start>=0&&end>start);
 let resolver,promesa,repuestos=[],chats=[];const ref={current:[]};const originales=ref.current;
 const ctx={messagesRef:ref,modoArranqueApp:modo,restaurarDeAlmacenGrande:()=>new Promise(r=>resolver=r),LS_KEYS:{MESSAGES:'mensajes',SAVED_CHATS:'chats',WORKSPACE_FILES:'archivos'},setMessages:v=>repuestos=v,setSavedChats:v=>chats=typeof v==='function'?v(chats):v,setTerminalLogs:()=>{},saveJSON:()=>{},setHayWorkspacePrevio:()=>{},CLAVE_WORKSPACE_PREVIO:'previo',prepararArranque:({mensajes:ms,chats:cs})=>({chats:st.archivarSinDuplicar(cs,ms)}),useEffect:fn=>fn()};
 let raw=app.slice(start,end+'\n  }, []);'.length).replace('void (async () => {','globalThis.hidratacion = (async () => {');vm.createContext(ctx);vm.runInContext(esbuild.transformSync(raw,{loader:'ts'}).code,ctx);assert.equal(ref.current,originales);if(cambio)ref.current=[];resolver({mensajes,chats:[{id:'c1',title:'Viejo',createdAt:1000,updatedAt:2000,messages:mensajes}]});await ctx.hidratacion;return {repuestos,chats};
}
(async()=>{
 for(const modo of ['restaurar','vacio']){
  const r=await probarHidratacion(modo,true);
  test('Restauración tardía no repone hilo tras limpiar, modo '+modo,()=>{assert.equal(r.repuestos.length,0);assert.equal(r.chats.length,0,'La hidratación tardía recupera el chat descartado');});
 }
 const r=await probarHidratacion('restaurar',false);test('Restauración normal sigue recuperando cuando la sesión no cambió',()=>{assert.equal(r.repuestos.length,2);assert.equal(r.chats.length,1);});
 console.log(`RESULTADO CHAT APLICADO: ${ok} correctas · ${fallos} fallos. Sin render de React ni inferencia real.`);process.exitCode=fallos?1:0;
})().catch(e=>{console.error(e);process.exitCode=2;});
