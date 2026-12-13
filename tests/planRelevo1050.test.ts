import assert from 'node:assert/strict';
import {aplicarRelevo,hojaParaMotor,revisionRelevo} from '../src/engine/planRelevo';
import {crearPlan} from '../src/engine/taskPlanner';
import {serializarPlanes,deserializarPlanes,prepararReanudacion,podarPlanes} from '../src/engine/taskStore';
import {prepararContextoHibrido} from '../src/engine/planContextoHibrido';
import {fijarConexionSeleccionada} from '../server/planConexionSeleccionada';
let ok=0;const errores:string[]=[];
function caso(n:string,f:()=>void){try{f();ok++;console.log('PASS '+n)}catch(e:any){errores.push(n+': '+e.message)}}
const p=crearPlan('Corregir sin borrar documentación',[
{id:'1',titulo:'Leer',peso:'io',tipo:'leer_archivo',dependeDe:[],datos:{ruta:'README.md'}},
{id:'2',titulo:'Escribir',peso:'io',tipo:'modelo',dependeDe:['1'],datos:{prompt:'corregir',contexto:'No borrar nada',_antecedentesChat:'restricción del usuario',_conexionPlan:{provider:'zai',modelo:'viejo'}}},
{id:'3',titulo:'Aceptar',peso:'io',tipo:'modelo',dependeDe:['2'],datos:{prompt:'revisar'}}], 'p1');
p.tareas[0].estado='hecha';p.tareas[0].resultado={resumen:'lectura real',artefactos:['README.md']};
p.tareas[1].estado='pendiente_validacion';p.tareas[1].resultado={resumen:'escrito',artefactos:['app.ts'],validacion:{estado:'pendiente',evidencia:['archivo confirmado'],pendientes:['Windows']}};
const conexion=fijarConexionSeleccionada({provider:'ollama',modelo:'qwen:0.6b'},{},()=>undefined);
caso('Local sin clave ni cloud',()=>{assert.equal(conexion.provider,'ollama');assert.equal(conexion.modelo,'qwen:0.6b')});
caso('Falta modelo no inventa selección',()=>assert.throws(()=>fijarConexionSeleccionada({provider:'ollama'},{},()=>undefined),/Falta/));
caso('Misma identidad, pasos y evidencia en relevo',()=>{const antes=JSON.stringify(p.tareas.map(t=>[t.id,t.estado,t.resultado,t.dependeDe]));assert.equal(aplicarRelevo(p,conexion,1),2);assert.equal(p.id,'p1');assert.equal(JSON.stringify(p.tareas.map(t=>[t.id,t.estado,t.resultado,t.dependeDe])),antes)});
caso('Solo cambia motor de pendientes ejecutables',()=>{assert.equal(p.tareas[2].datos?.modelo,'qwen:0.6b');assert.equal((p.tareas[1].datos?._conexionPlan as any).provider,'zai')});
caso('Relevo obsoleto rechazado',()=>assert.throws(()=>aplicarRelevo(p,conexion,1),/revisión/));
caso('Relevo concurrente rechazado',()=>{p.tareas[2].estado='en_curso';assert.throws(()=>aplicarRelevo(p,conexion,2),/curso/);p.tareas[2].estado='pendiente'});
caso('Hoja completa con estados y validación',()=>{const h=JSON.parse(hojaParaMotor(p,p.tareas[2]));assert.equal(h.planId,'p1');assert.equal(h.pasos.length,3);assert.equal(h.pasos[1].resultado.validacion.pendientes[0],'Windows')});
caso('Reanudar no vuelve a escribir pendiente de aceptación',()=>{prepararReanudacion(p);assert.equal(p.tareas[1].estado,'pendiente_validacion');assert.equal(p.tareas[0].estado,'hecha')});
caso('Revisión y contrato sobreviven reinicio',()=>{p.tareas[2].datos!.contexto='restricción '.repeat(1200);const q=deserializarPlanes(serializarPlanes([p])).planes[0];assert.equal(revisionRelevo(q),2);assert.equal(q.tareas[2].datos?.contexto,p.tareas[2].datos?.contexto)});
caso('Pendientes no desaparecen por antigüedad',()=>{p.estado='parcial';p.creadoEn=1;assert.equal(podarPlanes([p],Date.now(),0,1).planes.length,1)});
caso('Hoja llega a contexto de modelo',()=>{const h=hojaParaMotor(p,p.tareas[2]);const c=prepararContextoHibrido({_hojaRutaMotor:h,contexto:'no borrar'},'revisar',[]);assert.ok(c.datos.includes('HOJA DE RUTA'));assert.ok(c.datos.includes('p1'));assert.ok(c.contexto.includes('no borrar'))});
caso('Contexto excesivo rechaza, no recorta hoja',()=>assert.throws(()=>prepararContextoHibrido({_hojaRutaMotor:'x'.repeat(25000)},'continuar',[]),/no cabe/));
console.log(`${ok} comprobaciones OK · ${errores.length} FALLO`);errores.forEach(e=>console.error(e));process.exitCode=errores.length?1:0;
