import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
export function comprobarChat(url) {
  return new Promise(resolve => {
    const req=http.get(url,res=>{let text="";res.on("data",b=>{text+=b;if(text.length>300000)req.destroy();});
      res.on("end",()=>resolve(res.statusCode===200 && /CerebroNico/i.test(text) && /<html/i.test(text)));});
    req.setTimeout(2000,()=>req.destroy());req.on("error",()=>resolve(false));
  });
}
export async function esperarChat(url, {timeoutMs=180000, intervalMs=1000, probe=comprobarChat, open, now=()=>performance.now(), sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}) {
  const deadline=now()+Math.max(0,timeoutMs);
  while(now()<deadline) {
    const listo=await probe(url);
    if(now()>=deadline)return false;
    if(listo){if(open)await open(url);return true;}
    const restante=deadline-now();if(restante<=0)return false;
    await sleep(Math.min(Math.max(1,intervalMs),restante));
  }
  return false;
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const port=Number(process.env.PORT)||3000;
  const url=`http://127.0.0.1:${port}/`;
  const ok=await esperarChat(url,{open:()=>{
    if(process.platform!=="win32")return;
    const child=spawn("rundll32.exe",["url.dll,FileProtocolHandler",url],{detached:true,stdio:"ignore",windowsHide:true});
    child.on("error",e=>console.error("No se pudo abrir el navegador:",e.message));child.unref();
  }});
  if(!ok){console.error("El chat no respondió por HTTP. Revisar la consola del lanzador; no se abrió una página vacía.");process.exitCode=1;}
}
