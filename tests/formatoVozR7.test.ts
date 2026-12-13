import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {limpiarFormatoVozR7 as limpiar} from '../src/utils/formatoVozR7';
import {crearSegmentadorVoz} from '../src/utils/vozEnVivo';
test('negrita, cursiva, subrayado Markdown, tachado y resaltado conservan palabras',()=>{
 for(const x of ['**palabra**','***palabra***','*palabra*','__palabra__','___palabra___','_palabra_','~~palabra~~','==palabra==','<u>palabra</u>','<mark>palabra</mark>','<strong>palabra</strong>'])assert.equal(limpiar(x),'palabra',x);
});
test('multilínea y anidado no dejan asteriscos',()=>{
 assert.equal(limpiar('**primera\nsegunda**'),'primera\nsegunda');
 assert.equal(limpiar('**una *palabra* importante**'),'una palabra importante');
 assert.equal(limpiar('**área** y __漢字__.'),'área y 漢字.');
});
test('stream consume texto original: énfasis cruzando frases o letras no pausa ni repite',()=>{
 for(const raw of ['**Primera frase. Segunda frase.** Fin.','***Muy importante.*** Otra frase.','__Atención. Segunda parte.__ Fin.']){
  const s=crearSegmentadorVoz();const partes:string[]=[];
  for(let i=1;i<=raw.length;i++)partes.push(...s.extraer(raw.slice(0,i)));
  partes.push(...s.extraer(raw,true));assert(!partes.join(' ').includes('*'));assert(!partes.join(' ').includes('__'));assert.equal(partes.join(' '),limpiar(raw));
 }
});
test('marca abierta con pausa o EOF no se pronuncia',()=>{
 const s=crearSegmentadorVoz();assert.deepEqual(s.extraer('**Hola mundo.',true),['Hola mundo.']);
 assert.equal(limpiar('Resultado **importante'),'Resultado importante');
});
test('no borra operadores, identificadores, rutas ni código delimitado',()=>{
 for(const x of ['x * y','x ** 2','a_b','snake_case','C:/mi_carpeta/a.txt','`x ** 2`','```js\nconst x = a * b;\n```','2 * 3 = 6'])assert.equal(limpiar(x),x);
 const s=crearSegmentadorVoz();const x='Código. ```js\nconst total = a * b;\n```\nFin.';assert(s.extraer(x,true).join(' ').includes('a * b'));
});
test('texto plano intacto y limpieza idempotente',()=>{
 const x='Hola, ¿cómo estás? El total es 42.';assert.equal(limpiar(x),x);
 const y='**Muy importante**: __conservar todo__.';assert.equal(limpiar(limpiar(y)),limpiar(y));
});
test('Chat usa misma copia limpia antes de Gemini TTS y navegador; live limpia tras consumir',()=>{
 const c=fs.readFileSync('src/components/ChatCenter.tsx','utf8');assert(c.includes('return limpiarFormatoVozR7(quitarVallasConservandoTexto(raw, { codigo: "callar" }))'));assert(c.includes('const text = cleanTextForSpeech(fuente);'));assert(c.includes('speakConGemini({ ...msg, id: clave }, text, ttsVoice)'));assert(c.includes('hablarConNavegador({ ...msg, id: clave }, text)'));
 const l=fs.readFileSync('src/utils/vozEnVivo.ts','utf8');assert(l.includes('consumido+=parte;'));assert(l.includes('limpiarFormatoVozR7(parte)'));
});
