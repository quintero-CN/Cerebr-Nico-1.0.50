import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { AsyncLocalStorage } from "node:async_hooks";
import type express from "express";

interface FileRecord { hash: string; bytes: number; text?: string }
interface Snapshot { files: Record<string, FileRecord>; incomplete: boolean; omitted: string[] }
interface Turn { id: string; started: string; root?: string; before?: Snapshot; busy: number; closed: boolean; rootChanged?: boolean; concurrent: boolean; tools: string[] }
const SKIP = new Set(["node_modules", ".git", "dist", ".cerebro-db", ".cerebronico", "__pycache__", ".plugin-grants.json"]);
const SECRET = /(^|\/)(\.env(?:\..*)?|.*\.(?:pem|key|pfx)|credentials[^/]*|secrets[^/]*)$/i;
/** Inventario acotado: no sigue enlaces, no registra secretos y nunca declara completo un recorte. */
export function snapshot(root: string, maxFiles=2000, maxBytes=16*1024*1024): Snapshot {
  const result: Snapshot = {files:{},incomplete:false,omitted:[]};let bytes=0,count=0;
  const omit=(p:string)=>{result.incomplete=true;if(result.omitted.length<30)result.omitted.push(p);};
  const walk=(dir:string)=>{
    let entries: fs.Dirent[];
    try { entries=fs.readdirSync(dir,{withFileTypes:true}); } catch {omit(path.relative(root,dir));return;}
    for(const e of entries.sort((a,b)=>a.name.localeCompare(b.name))){
      if(SKIP.has(e.name))continue;
      const abs=path.join(dir,e.name), rel=path.relative(root,abs).replace(/\\/g,"/");
      if(SECRET.test(rel)){omit(rel);continue;}
      if(e.isSymbolicLink() || fs.lstatSync(abs).isSymbolicLink()){omit(rel);continue;}
      if(e.isDirectory()){walk(abs);continue;}
      if(!e.isFile())continue;
      try{
        const stat=fs.statSync(abs);
        if(count>=maxFiles || bytes+stat.size>maxBytes || stat.size>1024*1024){omit(rel);continue;}
        const b=fs.readFileSync(abs);bytes+=b.length;count++;
        const text=b.includes(0)?undefined:b.toString("utf8");
        result.files[rel]={hash:createHash("sha256").update(b).digest("hex"),bytes:b.length,...(text===undefined?{}:{text})};
      }catch{omit(rel);}
    }
  };walk(root);return result;
}
export function diffSnapshots(before: Snapshot, after: Snapshot) {
  return [...new Set([...Object.keys(before.files),...Object.keys(after.files)])].sort().flatMap(file=>{
    const a=before.files[file],b=after.files[file];
    if(a?.hash===b?.hash)return [];
    const kind=!a?"created":!b?"deleted":"modified";
    // Una ausencia en un inventario recortado no demuestra creación/eliminación.
    const uncertain=(!a && before.incomplete) || (!b && after.incomplete);
    return [{file,kind:uncertain?"unknown":kind,beforeHash:a?.hash,afterHash:b?.hash,beforeBytes:a?.bytes,afterBytes:b?.bytes,
      preview:a?.text!==undefined && b?.text!==undefined?{before:a.text.slice(0,4000),after:b.text.slice(0,4000)}:undefined}];
  });
}
export class TurnCheckpoints {
  readonly context=new AsyncLocalStorage<Turn>();
  private active=new Set<Turn>();
  constructor(private dataRoot:string,private resolveRoot:()=>string){}
  private dir(){const p=path.join(this.dataRoot,".cerebro-db","checkpoints");fs.mkdirSync(p,{recursive:true});return p;}
  private persist(t:Turn,phase:string,extra:object={}) {
    const payload={schema:1,id:t.id,started:t.started,root:t.root,phase,concurrent:t.concurrent,tools:t.tools,...extra};
    const file=path.join(this.dir(),t.id+".json");const tmp=file+".tmp";
    fs.writeFileSync(tmp,JSON.stringify(payload));fs.renameSync(tmp,file);
    fs.appendFileSync(path.join(this.dir(),"events.jsonl"),JSON.stringify({schema:1,id:t.id,phase,at:new Date().toISOString()})+"\n");
  }
  middleware: express.RequestHandler = (_req,res,next) => {
    const t:Turn={id:randomUUID(),started:new Date().toISOString(),busy:0,closed:false,concurrent:false,tools:[]};
    this.active.add(t);
    if(this.active.size>1)for(const item of this.active)item.concurrent=true;
    let closed=false;
    const close=()=>{if(closed)return;closed=true;t.closed=true;if(!t.busy)this.finish(t);};
    res.once("finish",close);res.once("close",close);
    this.context.run(t,next);
  };
  beforeEffect(tool:string): Turn | undefined {
    const t=this.context.getStore();if(!t)return;
    if(!t.before){t.root=this.resolveRoot();t.before=snapshot(t.root);this.persist(t,"checkpoint",{before:t.before});}
    // Si cambia la raíz durante el turno, no simular un diff de dos proyectos distintos.
    if(this.resolveRoot()!==t.root)t.rootChanged=true;
    t.busy++;t.tools.push(tool);return t;
  }
  afterEffect(t?:Turn):void {if(!t)return;t.busy--;if(t.closed && t.busy===0)this.finish(t);}
  private finish(t:Turn){
    try{if(t.before && t.root){const after=snapshot(t.root);this.persist(t,"closed",{before:t.before,after,diff:diffSnapshots(t.before,after),rootChanged:!!t.rootChanged,incomplete:!!t.rootChanged||t.before.incomplete||after.incomplete,attribution:t.concurrent?"concurrent-observation":"workspace-observation"});}}
    catch(e){console.error("[checkpoints] No se pudo cerrar el registro:",String(e));}
    finally{this.active.delete(t);}
  }
  list(){const d=this.dir();return fs.readdirSync(d).filter(f=>/^[a-f0-9-]+\.json$/.test(f)).sort().map(f=>{
    try{const v=JSON.parse(fs.readFileSync(path.join(d,f),"utf8"));return {id:v.id,started:v.started,phase:v.phase,concurrent:v.concurrent,incomplete:v.incomplete ?? v.before?.incomplete,diff:v.diff||[],tools:v.tools};}catch{return null;}
  }).filter(Boolean).sort((a,b)=>String(b?.started).localeCompare(String(a?.started))).slice(0,50);}
}
export function registerCheckpoints(app:express.Express,checkpoints:TurnCheckpoints,authorized:express.RequestHandler | ((req:express.Request)=>boolean)) {
  app.get("/api/turns/changes",(req,res)=>{
    if(!(authorized as (req:express.Request)=>boolean)(req))return res.status(401).json({error:"No autorizado"});
    return res.json({schema:1,restoreSupported:true,turns:checkpoints.list()});
  });
  app.use("/api/ai/stream",checkpoints.middleware);
}
