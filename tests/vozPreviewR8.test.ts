import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const app=fs.readFileSync('src/App.tsx','utf8');
function cambiar(vistaSuperior:string,activeCenterTab:string){
 const inicio=app.indexOf('// VOZ-R8:');assert(inicio>=0);
 const bloque=app.slice(inicio,app.indexOf('  }, [vistaSuperior, activeCenterTab]);',inicio));
 const cuerpo=bloque.slice(bloque.indexOf('useEffect(() => {')+'useEffect(() => {'.length);
 const eventos:string[]=[];
 new Function('vistaSuperior','activeCenterTab','window','Event',cuerpo)(vistaSuperior,activeCenterTab,{dispatchEvent:(e:any)=>eventos.push(e.type)},class {constructor(public type:string){}});
 return eventos;
}
test('abrir Previsualizador cancela micrófono pero no voz en vivo ni manual',()=>{
 for(const tab of ['chat','web-editor','ext:prueba'])assert.deepEqual(cambiar('previsualizador',tab),['cerebronico:dictado-detener']);
});
test('volver al Chat no detiene ni reinicia audio',()=>assert.deepEqual(cambiar('chat','chat'),[]));
test('otras pestañas conservan cancelación de voz en vivo y micrófono',()=>{
 for(const tab of ['web-editor','self-improvement','ext:prueba'])assert.deepEqual(cambiar('chat',tab),['cerebronico:dictado-detener','cerebronico:detener-voz-en-vivo']);
});
test('Chat sigue montado al mostrar Previsualizador: hidden no desmontaje',()=>{
 assert(app.includes('<div hidden={vistaSuperior === "previsualizador"} className="cn-frente-chat'));
 assert(app.includes('<div hidden={vistaSuperior !== "previsualizador"} className="cn-frente-preview'));
 assert(app.includes('<div className={activeCenterTab === "chat" ? "flex-1 min-h-0 flex flex-col" : "hidden"}>\n          <ChatCenter'));
});
test('limpiar y detener audio explícito mantienen sus controles',()=>{
 assert(app.includes('window.dispatchEvent(new Event("cerebronico:detener-voz"))'));
 const c=fs.readFileSync('src/components/ChatCenter.tsx','utf8');assert(c.includes('window.addEventListener("cerebronico:detener-voz", detener)'));
 const vivo=fs.readFileSync('src/components/VozEnVivo.tsx','utf8');assert(vivo.includes("window.addEventListener('cerebronico:detener-voz-en-vivo',cancelar)"));
});
