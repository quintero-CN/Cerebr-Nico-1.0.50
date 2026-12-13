import assert from 'node:assert/strict';
import {PlanRunner,Semaforo} from '../src/engine/planRunner';
import {GestorPlanes} from '../src/engine/taskStoreFs';
import {fijarConexionSeleccionada} from '../server/planConexionSeleccionada';
let ok=0;const errores:string[]=[];
async function caso(n:string,f:()=>any){try{await f();ok++;console.log('PASS '+n)}catch(e:any){errores.push(n+': '+e.message)}}
const dormir=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function esperar(f:()=>boolean){for(let i=0;i<400;i++){if(f())return;await dormir(5)}throw new Error('timeout')}
async function main(){
let disco='';let llamadas=0,modelos=0,maxModelos=0;const hojas:string[]=[];
const gestor=new GestorPlanes({leer:()=>disco,escribir:t=>{disco=t}},{checkpointCadaTareas:1});
const runner=new PlanRunner({gestor,automaticoPleno:true,medir:()=>({ramMedidaGB:16,ramLibreGB:12,nucleos:4}),ejecutar:async(t,s)=>{
assert.ok(!s.aborted);assert.ok(disco.includes(t.id));llamadas++;modelos++;maxModelos=Math.max(maxModelos,modelos);hojas.push(String(t.datos?._hojaRutaMotor));await dormir(20);modelos--;return {resumen:'respuesta comprobada por ejecutor de prueba'};}});
const plan=runner.crear('prueba de cola',[1,2,3].map(n=>({id:String(n),titulo:'modelo',peso:'io' as const,tipo:'modelo',dependeDe:[],datos:{prompt:'leer hoja'}})));
await caso('Crear y abrir estado no inicia trabajo',async()=>{await dormir(20);runner.listaPlanes();assert.equal(llamadas,0)});
await caso('Lanzamiento explícito termina en fondo',async()=>{assert.equal(runner.lanzar(plan.id).ok,true);await esperar(()=>!runner.enSegundoPlano(plan.id));assert.equal(plan.estado,'hecho');assert.equal(llamadas,3)});
await caso('Inferencia serial sobre límites medidos',()=>assert.equal(maxModelos,1));
await caso('Cada tarea lee hoja fresca del mismo plan',()=>{assert.equal(hojas.length,3);hojas.forEach(h=>assert.equal(JSON.parse(h).planId,plan.id));assert.ok(JSON.parse(hojas[1]).pasos.some((t:any)=>t.estado==='hecha'))});
await caso('Relevo guarda sin duplicar ni repetir hechos',async()=>{const c=fijarConexionSeleccionada({provider:'ollama',modelo:'qwen:0.6b'},{},()=>undefined);const antes=llamadas;assert.equal((await runner.relevar(plan.id,c,1)).ok,true);assert.equal(runner.listaPlanes().length,1);assert.equal(llamadas,antes);assert.ok(disco.includes('_revisionRelevo'))});
await caso('Relevo obsoleto no modifica disco',async()=>{const c=fijarConexionSeleccionada({provider:'ollama',modelo:'otro'},{},()=>undefined);const antes=disco;assert.equal((await runner.relevar(plan.id,c,1)).ok,false);assert.equal(disco,antes)});
await caso('Semáforo reserva huecos al drenar cola',async()=>{const s=new Semaforo({io:1,cpu:1});await s.adquirir('io');const a=s.adquirir('io');const b=s.adquirir('io');s.ajustar({io:2,cpu:1});await a;assert.equal(s.enCurso('io'),2);assert.equal(s.esperando('io'),1);s.liberar('io');await b;assert.equal(s.enCurso('io'),2);s.liberar('io');s.liberar('io');assert.equal(s.enCurso('io'),0)});
await caso('Checkpoint roto impide acciones',async()=>{let acciones=0;const g=new GestorPlanes({leer:()=>null,escribir:()=>{throw new Error('disco roto')}});const rr=new PlanRunner({gestor:g,automaticoPleno:true,medir:()=>({ramMedidaGB:16,ramLibreGB:12,nucleos:4}),ejecutar:async()=>{acciones++;return {resumen:'no debe ocurrir'}}});const p=rr.crear('fallo',[{id:'1',titulo:'acción',tipo:'escribir_archivo',peso:'io',dependeDe:[]}]);rr.lanzar(p.id);await esperar(()=>!rr.enSegundoPlano(p.id));assert.equal(acciones,0);assert.equal(p.estado,'fallido')});
console.log(`${ok} comprobaciones OK · ${errores.length} FALLO`);errores.forEach(e=>console.error(e));process.exitCode=errores.length?1:0;
}
main().catch(e=>{console.error(e);process.exitCode=1});
