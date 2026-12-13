#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const mode=process.argv[2]||'verificar',arg=process.argv[3];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=p=>fs.existsSync(p)?fs.readFileSync(p):null;
const same=(b,h)=>b===null?h===null:sha(b)===h;
if(!arg||!['aplicar','verificar','revertir'].includes(mode)){console.error('Uso: node aplicar.cjs verificar|aplicar|revertir "carpeta del proyecto"');process.exit(1);}
const root=path.resolve(arg),store=path.join(root,'.cn-parche-comunicacion-1050-r2'),estado=path.join(store,'estado.json');
const spec=JSON.parse(fs.readFileSync(path.join(__dirname,'ediciones.json'),'utf8'));
function dest(rel){if(!rel||path.isAbsolute(rel)||rel.includes('\\')||rel.split('/').includes('..'))throw Error('Ruta no admitida');return path.join(root,rel);}
function write(p,b){fs.mkdirSync(path.dirname(p),{recursive:true});const tmp=p+'.cn-r2-tmp';fs.writeFileSync(tmp,b);try{fs.renameSync(tmp,p);}catch(e){try{fs.unlinkSync(tmp);}catch{}throw e;}}
function rollback(done){for(const x of [...done].reverse()){if(x.before===null){try{fs.unlinkSync(dest(x.path));}catch{}}else write(dest(x.path),x.before);}}
try{
 const pkg=JSON.parse(fs.readFileSync(dest('package.json'),'utf8'));if(pkg.name!=='cerebronico-ide'||pkg.version!=='1.0.50')throw Error('Parche exclusivo de cerebronico-ide 1.0.50.');
 if(fs.existsSync(estado)){
  const st=JSON.parse(fs.readFileSync(estado,'utf8'));
  if(!st.revertido){
   for(const f of st.files)if(!same(read(dest(f.path)),f.after))throw Error('Cambio posterior detectado en '+f.path+'. Se conserva; no se fuerza la operación.');
   if(mode!=='revertir'){console.log('R2 ya aplicado; archivos verificados.');process.exit(0);}
   const restores=st.files.map(f=>({path:f.path,before:read(dest(f.path)),after:f.before===null?null:read(path.join(store,'originales',f.path))}));
   for(let i=0;i<restores.length;i++)if(!same(restores[i].after,st.files[i].before))throw Error('Respaldo inválido: '+restores[i].path);
   const done=[];try{for(const x of restores){if(x.after===null)fs.unlinkSync(dest(x.path));else write(dest(x.path),x.after);done.push(x);}}catch(e){rollback(done);throw e;}
   st.revertido=true;write(estado,Buffer.from(JSON.stringify(st,null,2)));console.log('REVERTIDO: originales exactos restaurados; recompila.');process.exit(0);
  }
 }
 if(mode==='revertir')throw Error('No hay una aplicación R2 activa para revertir.');
 const cache=new Map(),changes=[];
 function load(rel){if(!cache.has(rel)){const b=read(dest(rel));if(b===null)throw Error('Falta el archivo activo: '+rel);cache.set(rel,{before:b,text:b.toString('utf8').replace(/\r\n/g,'\n')});}return cache.get(rel);}
 for(const e of spec.ediciones){
  if(e.opcional&&!fs.existsSync(dest(e.archivo)))continue;
  const x=load(e.archivo);const count=x.text.split(e.buscar).length-1;
  if(count!==1){if(count===0&&x.text.includes(e.reemplazar))continue;if(count===0&&e.opcional)continue;throw Error('Edición no reconocida en '+e.archivo+'. No se modificó nada; envía ese archivo para adaptar el parche.');}
  x.text=x.text.replace(e.buscar,e.reemplazar);
 }
 for(const n of spec.nuevos){const b=read(dest(n.path));if(b!==null&&b.toString('utf8').replace(/\r\n/g,'\n')!==n.contenido)throw Error('Ya existe un archivo distinto: '+n.path);cache.set(n.path,{before:b,text:n.contenido});}
 const p=load('package.json'),j=JSON.parse(p.text);j.scripts??={};
 if(!j.scripts.predist)throw Error('No existe predist; requiere adaptación.');
 if(!j.scripts.predist.includes('scripts/preflight-dist.cjs'))j.scripts.predist='node scripts/preflight-dist.cjs && '+j.scripts.predist;
 Object.assign(j.scripts,spec.json.scripts);j.engines={...(j.engines||{}),...spec.json.engines};p.text=JSON.stringify(j,null,2)+'\n';
 const l=load('package-lock.json'),lock=JSON.parse(l.text);if(!lock.packages?.[''])throw Error('Lockfile no reconocido.');lock.packages[''].engines={...(lock.packages[''].engines||{}),...spec.json.engines};l.text=JSON.stringify(lock,null,2)+'\n';
 for(const [rel,x] of cache){const crlf=x.before&&x.before.toString('utf8').includes('\r\n');const after=Buffer.from(crlf?x.text.replace(/\n/g,'\r\n'):x.text);if(x.before===null||!after.equals(x.before))changes.push({path:rel,before:x.before,after});}
 console.log('VERIFICADO: '+changes.length+' archivos a actualizar con ediciones puntuales. Los sufijos de respaldos no se modifican.');
 if(mode==='verificar')process.exit(0);
 if(fs.existsSync(estado)){const old=JSON.parse(fs.readFileSync(estado,'utf8'));if(!old.revertido)throw Error('Hay un estado anterior activo.');const sub=path.join(store,'historial',Date.now().toString());fs.mkdirSync(sub,{recursive:true});fs.renameSync(estado,path.join(sub,'estado.json'));if(fs.existsSync(path.join(store,'originales')))fs.renameSync(path.join(store,'originales'),path.join(sub,'originales'));}
 for(const x of changes)if(x.before!==null)write(path.join(store,'originales',x.path),x.before);
 const st={id:spec.id,fecha:new Date().toISOString(),revertido:false,files:changes.map(x=>({path:x.path,before:x.before===null?null:sha(x.before),after:sha(x.after)}))};
 const done=[];try{for(const x of changes){write(dest(x.path),x.after);done.push(x);}}catch(e){rollback(done);throw e;}
 try{write(estado,Buffer.from(JSON.stringify(st,null,2)));}catch(e){rollback(done);throw e;}
 console.log('APLICADO R2: respaldo exacto creado. No se arrancaron servicios ni se tocaron modelos. Ejecuta pruebas y recompila.');
}catch(e){console.error('ERROR: '+e.message);process.exit(1);}
