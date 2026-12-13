import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const elegido=process.argv[2];
if(!elegido || !path.isAbsolute(elegido)) {console.error('Indicá una carpeta de datos absoluta, fuera de la instalación.');process.exit(1);}
const base=path.resolve(elegido),rel=path.relative(base,app),rel2=path.relative(app,base);
if(!rel || (!rel.startsWith('..')&&!path.isAbsolute(rel)) || (!rel2.startsWith('..')&&!path.isAbsolute(rel2))) {console.error('El entorno de datos debe estar separado de la instalación.');process.exit(1);}
fs.mkdirSync(base,{recursive:true});
const sesion=fs.mkdtempSync(path.join(base,'sesion-'));
const servidor=path.join(app,'dist','server.mjs');
if(!fs.existsSync(servidor)){console.error('Falta el servidor compilado. Ejecutá npm run build primero.');process.exit(1);}
console.log('Entorno nuevo sin raíces previas. Los proyectos no se borrarán al salir.');
console.log('Este lanzador no abre el navegador automáticamente.');
console.log('Cuando aparezca Escuchando, abrí http://127.0.0.1:'+String(Number(process.env.PORT)||3000));
console.log('Dejá esta consola abierta. No ejecutes a la vez el lanzador habitual.');
const hijo=spawn(process.execPath,[servidor],{cwd:app,stdio:'inherit',shell:false,env:{...process.env,NODE_ENV:'production',PROJECT_DIR:sesion,CN_PROJECT_DIR:sesion,CN_PERSISTIR_RUTAS:'0',HOST:'127.0.0.1',CN_HOST:'127.0.0.1'}});
hijo.once('error',e=>{console.error(e.message);process.exitCode=1;});
hijo.once('exit',code=>{process.exitCode=code??1;});
process.once('SIGINT',()=>hijo.kill('SIGINT'));
process.once('SIGTERM',()=>hijo.kill('SIGTERM'));
