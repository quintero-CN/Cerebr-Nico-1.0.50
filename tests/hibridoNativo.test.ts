// Contrato actualizado: sesión aislada explícita; comparación antes/ahora documentada.
import fs from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EventEmitter } from "node:events";
import { PluginHotReload } from "../server/pluginsHotReload";
import { snapshot, diffSnapshots, TurnCheckpoints } from "../server/checkpointsTurno";
import { elegirCliente } from "../src/engine/modoArranque";
import { planificar as planRestaurar } from "../server/restaurarTurno";
import { validateManifest } from "../src/engine/extensions";
import { actualizarCola } from "../src/engine/colaSinCarreras";
import { esperarChat } from "../scripts/abrir-chat.mjs";

const R=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const TMP=process.env.CN_TEST_TEMP || path.join(R,".cerebro-db","test-hibrido");
fs.mkdirSync(TMP,{recursive:true});const dir=fs.mkdtempSync(path.join(TMP,"caso-"));
let correctas=0;const fallos:string[]=[];
const c=(s:string,v:unknown)=>{if(v){correctas++;console.log("PASS "+s);}else {fallos.push(s);console.log("FALLO "+s);}};
const read=(p:string)=>fs.readFileSync(path.join(R,p),"utf8");
try {
  const sample=JSON.parse(read("docs/plugins/manifest.example.json"));
  c("ejemplo valido",validateManifest(sample).ok);
  c("legacy compatible",validateManifest({id:"acme.legacy",name:"Legacy",version:"1.0.0",main:"panel.html"}).ok);
  for(const [title,patch] of [
    ["schema no soportado",{schemaVersion:2}], ["hotReload inválido",{hotReload:1}], ["estado no implementado",{hotReload:{state:"preserve"}}],
    ["debounce fuera de rango",{hotReload:{debounceMs:20}}], ["ruta absoluta",{main:"C:\\panel.html"}], ["UNC",{main:"\\\\host\\panel.html"}],
    ["traversal",{main:"../panel.html"}], ["botón panel inexistente",{contributes:{buttons:[{id:"a.b",title:"B",location:"options-extensions",panelId:"no"}],panels:[]}}],
  ] as Array<[string,object]>)c(title,!validateManifest({...sample,...patch}).ok);
  const extRoot=path.join(dir,"extensions");const plug=path.join(extRoot,"acme.inspector");fs.mkdirSync(plug,{recursive:true});fs.writeFileSync(path.join(plug,"panel.html"),"<p>Inspector</p>");
  let live=new PluginHotReload(extRoot);
  c("nuevo plugin suspendido",!live.approved(sample));c("permiso pendiente",live.pending(sample).includes("workspace.read"));
  live.approve(sample);c("aprobación concede",live.approved(sample));
  live=new PluginHotReload(extRoot);c("concesión sobrevive reinicio",live.approved(sample));
  const raised={...sample,permissions:["workspace.read","workspace.write"]};c("aumento suspende",!live.approved(raised));
  c("permiso nuevo exacto",live.pending(raised).join() === "workspace.write");
  c("reducción permitida",live.approved({...sample,permissions:[]}));
  const rev=live.fingerprint("acme.inspector");c("revisión estable",rev===live.fingerprint("acme.inspector"));
  fs.writeFileSync(path.join(plug,"panel.html"),"<p>Nuevo botón</p>");c("cambio contenido cambia revisión",rev!==live.fingerprint("acme.inspector"));
  fs.writeFileSync(path.join(extRoot,".plugin-grants.json"),"roto");c("estado corrupto no concede",!new PluginHotReload(extRoot).approved(sample));
  c("cero permisos también pide primera aprobación",!new PluginHotReload(extRoot).approved({...sample,permissions:[]}));
  let rejected=false;try{live.fingerprint("../escape");}catch{rejected=true;}c("carpeta fuera rechazada",rejected);
  if(process.platform!=="win32") {fs.symlinkSync(path.join(plug,"panel.html"),path.join(plug,"enlace"));rejected=false;try{live.fingerprint("acme.inspector");}catch{rejected=true;}c("enlaces rechazados",rejected);fs.unlinkSync(path.join(plug,"enlace"));}
  const ws=path.join(dir,"workspace");fs.mkdirSync(ws);fs.writeFileSync(path.join(ws,"a.txt"),"antes");fs.writeFileSync(path.join(ws,"b.txt"),"borrar");fs.writeFileSync(path.join(ws,"bin.bin"),Buffer.from([0,1,2]));
  const before=snapshot(ws);fs.writeFileSync(path.join(ws,"a.txt"),"después");fs.unlinkSync(path.join(ws,"b.txt"));fs.writeFileSync(path.join(ws,"nuevo.txt"),"creado");
  const diff=diffSnapshots(before,snapshot(ws));
  c("modificación real",diff.find(d=>d.file==="a.txt")?.kind === "modified");
  c("creación real",diff.find(d=>d.file==="nuevo.txt")?.kind === "created");c("eliminación real",diff.find(d=>d.file==="b.txt")?.kind === "deleted");
  c("extractos antes/después",diff.find(d=>d.file==="a.txt")?.preview?.before === "antes");c("binario no se transcribe",before.files["bin.bin"].text === undefined);
  fs.writeFileSync(path.join(ws,".env"),"SECRET=clave");const partial=snapshot(ws);c("secreto omitido y parcial",partial.incomplete && !partial.files[".env"]);
  c("presupuesto marca parcial",snapshot(ws,1).incomplete);
  c("ausencia parcial no se declara creación",diffSnapshots({files:{},incomplete:true,omitted:[]},partial).every(d=>d.kind === "unknown"));
  const cp=new TurnCheckpoints(path.join(dir,"datos"),()=>ws);const res=new EventEmitter();
  cp.middleware({} as any,res as any,()=>{
    const token=cp.beforeEffect("write_file");
    c("checkpoint persiste antes del efecto",cp.list()[0]?.phase === "checkpoint");
    fs.writeFileSync(path.join(ws,"turno.txt"),"real");res.emit("close");
    c("cierre espera herramienta viva",cp.list()[0]?.phase === "checkpoint");cp.afterEffect(token);
  });
  const closed=cp.list()[0];c("cierre persistido",closed?.phase === "closed");c("diff turno incluye archivo",closed?.diff.some((d:any)=>d.file === "turno.txt"));
  c("eventos append-only",fs.readFileSync(path.join(dir,"datos",".cerebro-db","checkpoints","events.jsonl"),"utf8").trim().split("\n").length===2);
  const ref={current:[] as string[]};actualizarCola(ref,p=>[...p,"uno"]);actualizarCola(ref,p=>[...p,"dos"]);c("dos encolados sin render",ref.current.join() === "uno,dos");actualizarCola(ref,p=>p.slice(1));c("quitado inmediato",ref.current.join()==="dos");
  let probes=0,opens=0,reloj=0;
  const relojPrueba={now:()=>reloj,sleep:async(ms:number)=>{reloj+=ms;}};
  const ok=await esperarChat("http://127.0.0.1:3000/",{...relojPrueba,intervalMs:1,timeoutMs:100,probe:async()=>++probes===3,open:async()=>{opens++;}});
  c("navegador solo después de respuesta",ok && probes===3 && opens===1);
  c("no abre si falla",!(await esperarChat("http://127.0.0.1:3000/",{...relojPrueba,intervalMs:1,timeoutMs:3,probe:async()=>false,open:async()=>{opens++;}})) && opens===1);
  c("respuesta posterior al plazo no abre navegador",!(await esperarChat("http://127.0.0.1:3000/",{...relojPrueba,timeoutMs:3,probe:async()=>{reloj+=10;return true;},open:async()=>{opens++;}}))&&opens===1);
  c("plazo cero no sondea ni abre",!(await esperarChat("http://127.0.0.1:3000/",{...relojPrueba,timeoutMs:0,probe:async()=>{probes++;return true;},open:async()=>{opens++;}}))&&probes===3&&opens===1);
  const app=read("src/App.tsx"),chat=read("src/components/ChatCenter.tsx"),bat=read("iniciar_todo_windows.bat");
  c("gestor accesible desde cajón",read("src/components/PanelSecundario.tsx").includes("onClick={p.onExtensions}"));
  c("abrir gestor cierra cajón",app.includes("onExtensions={() => { setIsLeftOpen(false); setIsExtensionManagerOpen(true); }}"));
  c("reserva antes de preparar el contexto aislado",app.indexOf('preparingSendRef.current = true;')<app.indexOf('const evolutionContext = "";'));
  c("cola con autoridad inmediata cableada",app.includes("actualizarCola(messageQueueRef, value)"));
  c("Enter IME no envía",chat.includes("!e.nativeEvent.isComposing"));c("adjuntos cargando no envían",chat.includes("if (pendingNames.length > 0"));
  c("botón encolar visible",chat.includes('aria-label="Encolar mensaje"'));
  c("modo rápido fija NODE_ENV=production",/set "NODE_ENV=production"\r?\ncall npm run start/.test(bat));
  c("rama start termina explícita",/call npm run start\r?\nif %errorlevel% neq 0 goto :abrir_reintento\r?\ngoto :abrir_fin/.test(bat));
  // ── 28/11: el arranque que se caía y la restauración cableada ──────────────
  const bundle = { distExiste: true, nodeEnv: "development", esBundle: true };
  c("bundle con dist sirve lo compilado aunque NODE_ENV diga development", elegirCliente(bundle).servirProduccion);
  c("bundle sin dist no finge producción", !elegirCliente({ ...bundle, distExiste: false }).servirProduccion);
  c("fuente con tsx y NODE_ENV=development sigue eligiendo Vite", !elegirCliente({ distExiste: true, nodeEnv: "development", esBundle: false }).servirProduccion);
  c("fuente con NODE_ENV=production sirve dist", elegirCliente({ distExiste: true, nodeEnv: "production", esBundle: false }).servirProduccion);
  c("CN_USAR_VITE=1 fuerza Vite en el bundle", !elegirCliente({ ...bundle, forzarVite: "1" }).servirProduccion);
  c("el aviso dice por qué ignoró NODE_ENV", elegirCliente(bundle).avisos.join(" ").includes("se ignora en el bundle"));
  c("server usa la decisión pura", read("server.ts").includes("elegirCliente({") && read("server.ts").includes("esBundle:"));
  // Restauración: raíz ajena se rechaza ANTES de escribir.
  const datosR = path.join(dir, "datos-restore"); fs.mkdirSync(path.join(datosR, ".cerebro-db", "checkpoints"), { recursive: true });
  const wsR = path.join(dir, "proyecto-restore"); fs.mkdirSync(wsR);
  fs.writeFileSync(path.join(wsR, "x.txt"), "despues");
  const shaR = (t: string) => createHash("sha256").update(t).digest("hex");
  fs.writeFileSync(path.join(datosR, ".cerebro-db", "checkpoints", "turno-raiz.json"), JSON.stringify({ schema: 1, id: "turno-raiz", phase: "closed", root: path.join(dir, "otro-proyecto"), before: { files: { "x.txt": { hash: shaR("antes"), bytes: 5, text: "antes" } }, incomplete: false, omitted: [] }, after: { files: { "x.txt": { hash: shaR("despues"), bytes: 7, text: "despues" } }, incomplete: false, omitted: [] }, diff: [] }));
  c("restauración rechaza una raíz distinta a la del turno", planRestaurar(wsR, datosR, "turno-raiz", "x.txt").permitido === false);
  c("la negativa nombra la raíz", String(planRestaurar(wsR, datosR, "turno-raiz", "x.txt").motivo).includes("raíz"));
  c("restauración montada en el servidor", read("server.ts").includes("registerRestauracion(app,"));
  c("no destruye REANUDAR",bat.includes('if exist "%PROJECT_DIR%\\REANUDAR.md" goto :reanudar_conservado'));
  c("BAT ASCII CRLF",[...fs.readFileSync(path.join(R,"iniciar_todo_windows.bat"))].every(b=>b<128) && !/(?<!\r)\n/.test(bat));
} finally {fs.rmSync(dir,{recursive:true,force:true});}
console.log(`HIBRIDO NATIVO: ${correctas} correctas · ${fallos.length} fallos`);if(fallos.length)process.exit(1);
