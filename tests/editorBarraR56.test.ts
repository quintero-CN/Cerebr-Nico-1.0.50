import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {transform} from 'esbuild';
const leer=(r:string)=>fs.readFileSync(path.join(process.cwd(),r),'utf8');
const handler=(s:string)=>{const a=s.indexOf('        onIrEditor={() => {');assert(a>=0);return s.slice(a,s.indexOf('\n',a)).match(/onIrEditor=\{(.*)\}$/)![1];};
async function ejecutar(s:string,estado:any){
 const vals={setActiveView:(v:string)=>estado.vista=v,setVistaSuperior:(v:string)=>estado.frente=v,setActiveCenterTab:(v:string)=>estado.centro=v,setSeccionPanel:(v:string)=>estado.seccion=v,setIsLeftOpen:(v:boolean)=>estado.abierto=v};
 const js=(await transform('('+s+')',{loader:'tsx'})).code;
 new Function(...Object.keys(vals),'return '+js)(...Object.values(vals))();return estado;
}
test('defecto anterior reproducible: abrir pestaña web fuerza chat y no abre editor de archivos',()=>{
 const estado={centro:'chat',abierto:false};const openCenterTab=()=>{estado.centro='web-editor';};
 const openWebEditorTab=()=>{openCenterTab();estado.centro='chat';};
 const onIrEditor=()=>{estado.abierto=false;openWebEditorTab();};onIrEditor();
 assert.equal(estado.centro,'chat');assert.equal(estado.abierto,false);
 // Mantener la protección histórica contra preview automático que secuestra el chat.
 const app=leer('src/App.tsx');const a=app.indexOf('const openWebEditorTab =');const b=app.indexOf('/** Abre la pestaña',a);
 assert.match(app.slice(a,b),/setActiveCenterTab\("chat"\)/);
});
test('callback REAL de App abre panel editor desde chat o preview con datos intactos',async()=>{
 const s=handler(leer('src/App.tsx'));
 for(const frente of ['chat','previsualizador']){
  const archivo={id:'obra',content:'cambio sin guardar',modified:true};const st={vista:'ide',frente,centro:'web-editor',seccion:'motor',abierto:false,archivo,pc:false,perfil:'chat'};
  await ejecutar(s,st);assert.equal(st.frente,'chat');assert.equal(st.centro,'chat');assert.equal(st.seccion,'editor');assert.equal(st.abierto,true);
  assert.equal(st.archivo,archivo);assert.equal(st.archivo.content,'cambio sin guardar');assert.equal(st.pc,false);assert.equal(st.perfil,'chat');
 }
 assert.doesNotMatch(s,/openWebEditorTab|setWorkspaceFiles|cambiarControl|setPcMode|fetch\(/);
});
test('editor activo depende de panel real y conexión a RightSidebar, no de pestaña invisible',()=>{
 const app=leer('src/App.tsx'),panel=leer('src/components/PanelSecundario.tsx');
 assert(app.includes('editorActivo={isLeftOpen && seccionPanel === "editor"}'));
 assert(app.includes('<PanelSecundario abierto={isLeftOpen} seccion={seccionPanel}'));
 assert.match(app,/editor=\{<div className="cn-panel-editor">[\s\S]*?<RightSidebar/);
 assert.match(panel,/section hidden=\{p.seccion !== "editor"\}[^>]*aria-label=\{"Editor del proyecto"\}/);
 assert.match(panel,/cn-panel-editor-amplio/);
 assert.match(leer('src/components/Header.tsx'),/aria-expanded=\{Boolean\(p.editorActivo\)\} aria-controls="cn-cajon"/);
});
test('borde inferior útil sin reserva obsoleta; footer en flujo fuera del workspace',()=>{
 const app=leer('src/App.tsx'),css=leer('src/index.css');
 const shell=app.split('\n').find(l=>l.includes('data-cn="app-shell"'))!;
 assert(shell.includes('cn-app-shell'));assert(!shell.includes('pb-[26px]'));
 assert.match(css,/\.cn-app-shell\{[^}]*height:100dvh[^}]*padding-bottom:0/);
 assert.match(css,/\.cn-app-shell>\.cn-chat-menu-dock\{[^}]*safe-area-inset-bottom/);
 assert.match(css,/\.cn-chat-menu-dock\{[^}]*position:relative/);
 assert(app.includes('flex-1 min-h-0 flex overflow-hidden relative select-text'));
 assert.match(app,/<footer className="cn-chat-menu-dock"[^>]*hidden=\{vistaSuperior !== "chat"\}/);
});
test('R55 permanece: voz, dictado y ambiente únicos y catálogo sin omisiones',()=>{
 const header=leer('src/components/Header.tsx'),chat=leer('src/components/ChatCenter.tsx');
 assert.equal((header.match(/<AudioAmbiente\b/g)||[]).length,1);
 assert.equal((chat.match(/<VozEnVivo\b/g)||[]).length,1);
 assert.equal((chat.match(/<DictadoChat\b/g)||[]).length,1);
 const c=leer('scripts/validar.mjs');for(const id of ['editorBarraR56','audioChatR55','interfazR54','regresionR53'])assert(c.includes('id:"'+id+'"'));
});
