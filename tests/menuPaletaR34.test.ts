import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PanelSecundario} from '../src/components/PanelSecundario';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=(p:string)=>fs.readFileSync(path.join(root,p),'utf8');
test('Opciones distingue buscador y paleta de colores, conservando ambos botones',()=>{
 const s=read('src/components/PanelSecundario.tsx');
 assert.match(s,/onClick=\{p\.onBuscarComando\}>\{'Buscar comando/);
 assert.match(s,/onClick=\{p\.onPaleta\}>\{'Paleta de colores'/);
 const html=renderToStaticMarkup(React.createElement(PanelSecundario,{abierto:true,seccion:'interfaz',onSeccion:()=>{},onCerrar:()=>{},onPaleta:()=>{},onBuscarComando:()=>{},historialRef:()=>{},contextoRef:()=>{},chatAjustesRef:()=>{}}));
 assert(html.includes('Buscar comando'));assert(html.includes('Paleta de colores'));assert(html.includes('Fuente, tamaño y color del texto por sección.'));
});
test('App abre aspecto para colores, no el buscador, y preserva Ctrl Shift P',()=>{
 const s=read('src/App.tsx');
 const color=s.match(/onPaleta=\{([^\n]+)\}/)?.[1];assert(color);assert(color.includes('cerebronico:abrir-aspecto'));assert(color.includes('setPaletaAbierta(false)'));assert(!color.includes('setPaletaAbierta(true)'));
 const search=s.match(/onBuscarComando=\{([^\n]+)\}/)?.[1];assert(search?.includes('setPaletaAbierta(true)'));
 assert(s.includes('setPaletaAbierta((v) => !v)'));assert(s.includes('<PaletaComandos'));
 assert(read('src/components/PanelAspecto.tsx').includes('window.addEventListener("cerebronico:abrir-aspecto", abrir)'));
});
test('Menu general bajo el chat, fuera de Interfaz y sin borrar controles',()=>{
 const app=read('src/App.tsx'),header=read('src/components/Header.tsx');
 assert(app.includes('<footer className="cn-chat-menu-dock"'));assert(app.indexOf('<footer className="cn-chat-menu-dock"')>app.indexOf('cn-frente-chat'));assert(app.includes('<div ref={setSlotGenerales} />'));assert(!app.includes('Barra general y acciones de la app'));
 assert(header.includes('data-cn="menu-debajo-chat"'));assert(header.includes('settingsTarget ? createPortal'));assert(header.includes('cnMenuOpen && createPortal'));assert(header.includes('role="dialog" aria-modal="true"'));assert(header.includes('document.body'));
 for(const label of ['Paleta de colores','Guardar','Abrir','Menú CN'])assert(header.includes(label));
});
test('Modal amplio, scroll propio, Escape y foco de retorno',()=>{
 const css=read('src/index.css'),s=read('src/components/Header.tsx');assert.match(css,/\.cn-main-menu-dialog\{[^}]*position:fixed;inset:12px/);assert.match(css,/\.cn-menu-content\{[^}]*overflow-y:auto/);assert(css.includes('@media(max-width:680px)'));assert(s.includes('e.key === "Escape"'));assert(s.includes('e.key !== "Tab"'));assert(s.includes('cnMenuTriggerRef.current?.focus()'));
});
test('Suite R34 integra el ritual sin reemplazar R32 ni R33',()=>{
 const s=read('scripts/validar.mjs');for(const n of ['tests/menuPaletaR34.test.ts','tests/raizEstableR32.test.ts','tests/fuentesIdeR30.test.ts'])assert(s.includes(n));assert(read('tests/fuentesIdeR30.test.ts').includes('tieneRaizPuente'));
});
