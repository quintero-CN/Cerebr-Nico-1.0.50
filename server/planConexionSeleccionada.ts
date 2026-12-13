import {randomUUID} from "node:crypto";
import {fijarConexionPlanHibrido, type ConexionPlanHibrido} from "./planCloudHibrido";
export type ConexionSeleccionada = ConexionPlanHibrido | {id:string; provider:"ollama"; modelo:string; localUrl?:string; revision:1; creadaEn:number; modo:"local-herramientas-locales"};
export function fijarConexionSeleccionada(s:any, claves:Record<string,any>, entorno:(p:string)=>string|undefined): ConexionSeleccionada {
  const provider=String(s?.provider || claves.provider || "").trim().toLowerCase();
  if (provider !== "ollama") return fijarConexionPlanHibrido(s,claves,entorno);
  const modelo=String(s?.modelo || claves.modelo || "").trim();
  if (!modelo) throw Object.assign(new Error("Falta el modelo local seleccionado; no se elige otro automáticamente."),{fatal:true});
  const localUrl=String(s?.ollamaUrl || claves.ollamaUrl || "").trim();
  if (localUrl) {
    let u:URL; try {u=new URL(localUrl)} catch {throw new Error("URL local inválida")}
    if (u.protocol!=="http:" || !["127.0.0.1","localhost","[::1]"].includes(u.hostname) || !["11434","11436"].includes(u.port) || u.username || u.password || u.search || u.hash || u.pathname!=="/") throw new Error("El plan local admite solo Ollama o el puente local autorizado (:11434/:11436), sin rutas ni credenciales incrustadas.");
  }
  return {id:randomUUID(),provider:"ollama",modelo,...(localUrl ? {localUrl:localUrl.replace(/\/+$/, "")} : {}),revision:1,creadaEn:Date.now(),modo:"local-herramientas-locales"};
}
