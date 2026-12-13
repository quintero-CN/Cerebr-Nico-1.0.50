import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import express from "express";
import { getAllToolNames } from "../src/engine/toolRegistry";
import { ejecutarTextura, SPEC_GENERAR_TEXTURA, registrarPackTexturas } from "../server/herramientaTextura";
import { registrarTexturas } from "../server/routers/texturas";
import { prepararTextura, generarTextura, GUIA_RENDER } from "../src/engine/texturas";
import { listarArbolObra } from "../server/arbolObra";
import { clasificarRuta } from "../src/engine/aduanaArbol";
let n = 0;
function ck(nombre: string, valor: boolean) { assert(valor, nombre); n++; }
// Entrada hostil: traversal, claves enviadas por body y DB interna sembrada.
for (const nombre of ["../x", "/x", "C:\\x", "x.png", ".cerebro-db", "x/y"]) {
  assert.throws(() => prepararTextura({ prompt: "p", nombre })); n++;
}
assert.throws(() => prepararTextura({ prompt: "" })); n++;
assert.throws(() => prepararTextura({ prompt: "x", ancho: 255 })); n++;
const p = prepararTextura({ prompt: "p", nombre: "asfalto" });
ck("tamaño conservador", p.ancho === 512 && p.alto === 512);
ck("ruta confinada", p.salida === "public/textures/asfalto.jpg");
ck("prompt albedo no mapa normal", p.prompt.includes("Base color only"));
let urls: string[] = [];
const fetchImpl = (async (url: any) => {
  urls.push(String(url));
  return new Response("Sin cuota", { status: 402 });
}) as typeof fetch;
const r = await generarTextura({ prompt: "p", keyGemini: "SECRETO", tokenPollinations: "SALDO", permitirPago: true }, { fetchImpl });
ck("sin pago ni fallback aun con claves hostiles", urls.length === 1 && urls[0].startsWith("https://image.pollinations.ai/") && !urls[0].includes("token=") && !urls.join().includes("SECRETO"));
ck("cuota declarada", !r.ok && r.fallos.some(f => f.motivo.includes("402")));
let llamadas = 0;
const bytes = new Uint8Array(2048); bytes.set([0xff,0xd8,0xff]);
const exito = await generarTextura({ prompt: "p", nombre: "piedra", seed: 7 }, { fetchImpl: (async () => {
  llamadas++;
  if (llamadas === 1) return new Response("congestion", { status: 503 });
  return new Response(bytes, { headers: {"content-type": "image/jpeg", "x-model-used": "sana"} });
}) as typeof fetch, dormir: async () => {} });
ck("reintento sin otro proveedor", llamadas === 2 && exito.ok && exito.proveedor === "pollinations");
ck("modelo real no pedido", exito.modeloUsado === "sana");
ck("no material completo", GUIA_RENDER.some(p => p.includes("No copies el albedo")));
const base = fs.mkdtempSync(path.join(os.tmpdir(), "cn-texturas-db-"));
try {
  for (const dir of [".cerebro-db", "nested/.cerebro-db", ".cn-sync", "node_modules"]) { fs.mkdirSync(path.join(base,dir),{recursive:true}); fs.writeFileSync(path.join(base,dir,"contaminacion.txt"),"NO DEBE ABRIRSE"); }
  fs.writeFileSync(path.join(base,"index.html"),"obra");
  const files = listarArbolObra(rel => path.resolve(base,rel)).files;
  ck("DB sembrada no contamina el censo real", files.join() === "index.html");
  ck("DB no entra al empaque", clasificarRuta("nested/.cerebro-db/contaminacion.txt").veredicto === "prohibido");
} finally { fs.rmSync(base,{recursive:true,force:true}); }
const httpBase = fs.mkdtempSync(path.join(os.tmpdir(), "cn-texturas-http-"));
fs.rmSync(httpBase, {recursive:true,force:true}); fs.mkdirSync(httpBase,{recursive:true});
let raiz = path.join(httpBase,"obra"); fs.mkdirSync(raiz);
let autorizar = false, cambiar = false, generaciones = 0;
const api = express(); api.use(express.json());
registrarTexturas(api, { autorizado: () => autorizar, resolver: rel => path.resolve(raiz,rel), generar: async datos => {
  generaciones++;
  const peticion = prepararTextura(datos);
  if (cambiar) { raiz = path.join(httpBase,"otra"); fs.mkdirSync(raiz,{recursive:true}); }
  return { ok:true, bytes, proveedor:"pollinations", modeloUsado:"sana", tipoMime:"image/jpeg", advertencias:[], fallos:[], peticion };
}});
const srv = await new Promise<any>(resolve => { const s=api.listen(0,"127.0.0.1",()=>resolve(s)); });
const url = `http://127.0.0.1:${srv.address().port}`;
const pedir = (nombre: string) => fetch(url+"/api/engine/texturas", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({prompt:"p",nombre})});
try {
  ck("HTTP sin autorización bloquea antes de generar", (await pedir("x")).status === 401 && generaciones === 0);
  autorizar=true;
  ck("HTTP entrada hostil no toca proveedor", (await pedir("../x")).status === 400 && generaciones === 0);
  const respuesta = await pedir("real"); const d:any = await respuesta.json();
  ck("HTTP guarda bytes reales en obra", respuesta.ok && d.ruta === "public/textures/real.jpg" && fs.readFileSync(path.join(raiz,d.ruta)).equals(Buffer.from(bytes)));
  ck("HTTP no finge material PBR", d.materialCompleto === false);
  ck("HTTP no sobrescribe archivo", (await pedir("real")).status === 409);
  ck("HTTP manual disponible", (await fetch(url+"/api/engine/texturas/manual")).ok);
  cambiar=true;
  ck("HTTP cambio de obra bloquea guardado", (await pedir("cambio")).status === 409 && !fs.existsSync(path.join(raiz,"public/textures/cambio.jpg")));
  cambiar=false;
  const externo=path.join(httpBase,"externo");fs.mkdirSync(externo);
  fs.symlinkSync(externo,path.join(raiz,"public"),process.platform === "win32" ? "junction" : "dir");
  ck("HTTP enlace hostil no escribe fuera", (await pedir("escape")).status === 500 && !fs.existsSync(path.join(externo,"textures/escape.jpg")));
} finally { await new Promise<void>(resolve => srv.close(()=>resolve())); fs.rmSync(httpBase,{recursive:true,force:true}); }
let destino = "", cuerpo: any;
const toolResult = JSON.parse(await ejecutarTextura({prompt:"p",nombre:"asfalto",keyGemini:"SECRETO",tokenPollinations:"SALDO"}, 3000, undefined, (async (url: any, init: any) => {
  destino=String(url); cuerpo=JSON.parse(init.body);
  return new Response(JSON.stringify({ok:true,ruta:"public/textures/asfalto.jpg"}),{headers:{"content-type":"application/json"}});
}) as typeof fetch));
ck("herramienta llama ruta local sin claves de proveedor", toolResult.ok && destino === "http://127.0.0.1:3000/api/engine/texturas" && !JSON.stringify(cuerpo).includes("SECRETO") && !JSON.stringify(cuerpo).includes("SALDO"));
ck("herramienta declarada para agente", SPEC_GENERAR_TEXTURA.function.name === "generar_textura");
registrarPackTexturas();
ck("registro real incluye textura para selección del modelo", getAllToolNames().includes("generar_textura"));
console.log(`texturas · ${n} correctas`);
