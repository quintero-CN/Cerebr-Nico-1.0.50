import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { transform } from 'esbuild';
const root=process.cwd(),leer=(r:string)=>fs.readFileSync(path.join(root,r),'utf8');
test('Editor abre el panel de archivos real sin cerrar ni borrar obra, cambiar modo o permisos',async()=>{
 const s=leer('src/App.tsx');const a=s.indexOf('        onIrEditor={() => {'),b=s.indexOf('\n',a);assert(a>0);
 const handler=s.slice(a,b).match(/onIrEditor=\{(.*)\}$/)![1];const eventos:string[]=[];
 const vals={setActiveView:(v:string)=>eventos.push('vista:'+v),setVistaSuperior:(v:string)=>eventos.push('frente:'+v),setActiveCenterTab:(v:string)=>eventos.push('centro:'+v),setSeccionPanel:(v:string)=>eventos.push('seccion:'+v),setIsLeftOpen:(v:boolean)=>eventos.push('opciones:'+v)};
 const js=(await transform('('+handler+')',{loader:'tsx'})).code;const f=new Function(...Object.keys(vals),'return '+js)(...Object.values(vals));f();assert.deepEqual(eventos,['vista:ide','frente:chat','centro:chat','seccion:editor','opciones:true']);
 assert(s.includes('editorActivo={isLeftOpen && seccionPanel === "editor"}'));
 assert(!handler.includes('openWebEditorTab')); // esa función fuerza chat y NO abre los archivos
});
test('Header ofrece Editor accesible conectado al callback y marca la pestaña activa',()=>{
 const s=leer('src/components/Header.tsx');assert.match(s,/data-cn="barra-editor"/);assert.match(s,/onClick=\{\(\) => p.onIrEditor\?\.\(\)\}/);assert.match(s,/aria-current=\{p.editorActivo \? "page" : undefined\}/);
});
test('Barra inferior y puertos no piden dos renglones; recursos no se ocultan en pantallas pequeñas',()=>{
 const s=leer('src/components/Header.tsx');const line=s.split('\n').find(l=>l.includes('data-cn="menu-debajo-chat"'))!;assert(line.includes('flex-nowrap'));assert(!line.includes('flex-wrap '));
 assert.match(s,/cn-barra-puertos flex flex-nowrap/);assert.match(s,/cn-barra-recursos flex items-center/);assert(!s.includes('hidden lg:flex items-center gap-2 bg-[#060a14]'));
});
test('CSS final no envuelve barras; scroll local y controles sin encogimiento',()=>{
 const s=leer('src/index.css').split('/* R54:')[1];assert(s);assert.match(s,/\.cn-ui-header\{[^}]*flex-wrap:nowrap[^}]*overflow-x:auto/);assert.match(s,/\.cn-chat-menu-toolbar\{[^}]*flex-wrap:nowrap[^}]*overflow-x:auto/);assert.match(s,/\.cn-chat-acciones-derecha\{flex-wrap:nowrap;max-width:none\}/);assert.match(s,/\.cn-chat-menu-toolbar button[^}]*flex-shrink:0/);
});
test('Menú general sigue en portal al body y el dock conserva semántica y ocultación',()=>{
 const s=leer('src/components/Header.tsx');assert(s.includes('cnMenuOpen && createPortal('));assert(s.includes('document.body'));const app=leer('src/App.tsx');assert(app.includes('hidden={vistaSuperior !== "chat"}'));assert(app.includes('className="cn-chat-menu-dock"'));
});
