const fs=require('fs');const path=require('path');
/** Longest measured startup first among services whose dependencies have launched. */
function ordenar(servicios,medidas={}) {
 const pendientes=servicios.map((s,i)=>({...s,_i:i})),salida=[];const lanzados=new Set();
 while(pendientes.length){
  const listos=pendientes.filter(s=>(s.dependeDe||[]).every(id=>lanzados.has(id)||!pendientes.some(p=>p.id===id)));
  if(!listos.length)throw new Error('Dependencias de arranque cíclicas');
  listos.sort((a,b)=>(Number(medidas[b.id]?.medianaMs)||b.estimadoMs||0)-(Number(medidas[a.id]?.medianaMs)||a.estimadoMs||0)||a._i-b._i);
  const s=listos[0];pendientes.splice(pendientes.indexOf(s),1);lanzados.add(s.id);const {_i,...p}=s;salida.push(p);
 }return salida;
}
function leer(ruta){try{return JSON.parse(fs.readFileSync(ruta,'utf8'));}catch{return {};}}
function registrar(ruta,id,ms){if(!Number.isFinite(ms)||ms<0)return;const d=leer(ruta);const muestras=[...(Array.isArray(d[id]?.muestras)?d[id].muestras:[]),Math.round(ms)].slice(-9);const orden=[...muestras].sort((a,b)=>a-b);d[id]={muestras,medianaMs:orden[Math.floor(orden.length/2)],actualizado:new Date().toISOString()};fs.mkdirSync(path.dirname(ruta),{recursive:true});const tmp=ruta+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(d,null,2));fs.renameSync(tmp,ruta);}
module.exports={ordenar,leer,registrar};
