import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validarComandoWindows} from '../src/engine/comandoEntrante';
import {resultadoHojaCorrecto} from '../server/hojaRutaPersistente';
import {simular} from './soporteOllama1050';
import {ProgresoOllama} from '../server/protocoloOllama';

test('cmd.exe rechaza cat/ls y cd Unix con explicación; no reescribe comandos',()=>{
 for(const cmd of ['cd /Cerebronico/RACER-3D && cat index.html','cd C:/Users/BirdBox/Documents/ && ls -la','CAT index.html','ls -la'])assert.match(validarComandoWindows(cmd,'win32')||'',/Windows/);
 for(const cmd of ['cd /d "C:\\Cerebronico\\RACER-3D" && dir','type index.html','node -e "console.log(\'cat\')"','echo "texto && ls -la"','powershell -Command "Get-ChildItem"'])assert.equal(validarComandoWindows(cmd,'win32'),null);
 assert.equal(validarComandoWindows('ls -la','linux'),null);
 const source=fs.readFileSync('server.ts','utf8');const a=source.indexOf('async function runCommand('),b=source.indexOf('// Determina la ventana',a);const cuerpo=source.slice(a,b);
 assert(cuerpo.indexOf('validarComandoWindows')<cuerpo.indexOf('execAsync'));
});
test('resultado real no trata exitCode 1, error o timeout como éxito',()=>{
 for(const r of [{exitCode:1},{exit_code:1},{returncode:1},{timedOut:true},{error:'no reconocido'},{ok:false}])assert.equal(resultadoHojaCorrecto(r),false);
 assert.equal(resultadoHojaCorrecto({exitCode:0}),true);
});
test('bucle real corta tras tres comandos fallidos distintos sin otra inferencia',async()=>{
 let llamadas=0;
 const r=await simular('run_command',Array.from({length:9},(_,i)=>({command:'comando-incompatible-'+i})),false,false,{executeToolCall:async()=>{llamadas++;return JSON.stringify({stdout:'',stderr:'no se reconoce',exitCode:1,timedOut:false});}});
 assert.equal(llamadas,3);assert.equal(r.peticiones,3);
 assert.equal(r.eventos.filter(e=>e.type==='action'&&e.action.ok===false).length,3);
 assert(r.eventos.some(e=>e.type==='incomplete'));
 assert.match(r.texto,/3 ejecuciones fallidas/);
});
test('una ejecución corregida reinicia la cuenta; lecturas no la disfrazan',async()=>{
 let llamadas=0;
 const r=await simular('run_command',Array.from({length:5},(_,i)=>({command:'paso-'+i})),false,false,{executeToolCall:async()=>JSON.stringify({exitCode:++llamadas===3?0:1})});
 assert.equal(llamadas,5);assert.equal(r.texto,'Respuesta final');
});

test('lecturas entre fallos no reinician la cuenta; una escritura correcta sí',()=>{
 const p=new ProgresoOllama();
 for(let i=0;i<3;i++){p.registrar('run_command',{command:'fallo-'+i},false);p.registrar('read_file',{path:'archivo-'+i},true);}
 assert.match(p.corte()||'',/3 ejecuciones fallidas/);
 p.registrar('write_file',{path:'corregido'},true);assert.equal(p.corte(),null);
});
