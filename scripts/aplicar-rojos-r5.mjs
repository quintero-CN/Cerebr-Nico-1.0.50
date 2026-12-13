import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const aplicar=process.argv.includes('--aplicar');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
if(pkg.version!=='1.0.50'||!fs.existsSync(path.join(root,'server.ts')))throw new Error('Base distinta: se requiere instalación fuente PC 1.0.50. No se cambió nada.');
if(path.resolve(root).toLowerCase()==='c:\\cerebronico')throw new Error('No se aplica en la raíz de datos.');
const archivo=path.join(root,'scripts/validar.mjs');
const antes=fs.readFileSync(archivo,'utf8');
if(!/const\s+SUITES\s*=\s*\[/.test(antes))throw new Error('Catálogo distinto: no se reemplaza ni se pisa.');
const nuevas=[['hindsightPresupuesto1050','Recall: presupuesto compartido, embeddings conservados'],['inventarioLimpieza1050','Inventario: 543 exclusiones, LF y CRLF'],['rojosWindows1050','Windows: resultados reales y corte de comandos fallidos']];
const faltantes=nuevas.filter(([n])=>!new RegExp('archivo\\s*:\\s*["\']tests/'+n+'\\.test\\.ts["\']').test(antes));
for(const [n] of nuevas)if(!fs.existsSync(path.join(root,'tests',n+'.test.ts')))throw new Error('Falta suite '+n+'; pegá el paquete completo antes de aplicar.');
const entradas=faltantes.map(([n,q])=>'  {id:'+JSON.stringify(n)+',archivo:'+JSON.stringify('tests/'+n+'.test.ts')+',que:'+JSON.stringify(q)+'},').join('\n');
const despues=entradas?antes.replace(/(const\s+SUITES\s*=\s*\[)/,'$1\n'+entradas):antes;
const rels=['CAMBIOS.json','EXPORT-CONTEXTO.md','MANIFIESTO.json'].filter(n=>fs.existsSync(path.join(root,n)));
for(const pref of ['PARCHE-PC1050-L2-COLA-R1/EVIDENCIA','PARCHE-PC1050-L2-ROJOS-R2/EVIDENCIA']){
 const dir=path.join(root,pref);if(!fs.existsSync(dir))continue;
 if(fs.lstatSync(dir).isSymbolicLink())throw new Error('No se atraviesan enlaces en evidencia.');
 for(const n of fs.readdirSync(dir))if(n.endsWith('.log'))rels.push(pref+'/'+n);
}
for(const rel of rels)if(!fs.lstatSync(path.join(root,rel)).isFile()||fs.lstatSync(path.join(root,rel)).isSymbolicLink())throw new Error('No se mueve una ruta que no sea archivo regular: '+rel);
console.log('R5: '+faltantes.length+' suites a registrar, '+rels.length+' auxiliares/logs a resguardar.');
if(!aplicar){console.log('Sólo diagnóstico. Ejecutá APLICAR-R5.cmd para aplicar sin borrar datos.');process.exit(0);}
if(despues===antes&&!rels.length){console.log('R5 ya aplicado; no se cambió nada.');process.exit(0);}
const respaldo=fs.mkdtempSync(path.join(path.dirname(root),'RESGUARDO-CEREBRONICO-R5-'));
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const copiar=(rel)=>{const src=path.join(root,rel),dst=path.join(respaldo,rel);fs.mkdirSync(path.dirname(dst),{recursive:true});const h=hash(src);fs.copyFileSync(src,dst);if(hash(dst)!==h||hash(src)!==h)throw new Error('Respaldo no confirmado: '+rel);return h;};
const registro=[];
try {
 if(despues!==antes){copiar('scripts/validar.mjs');fs.writeFileSync(archivo,despues);if(fs.readFileSync(archivo,'utf8')!==despues)throw new Error('Catálogo no confirmado');}
 for(const rel of rels){const sha256=copiar(rel);if(hash(path.join(root,rel))!==sha256)throw new Error('Archivo cambió durante el resguardo');fs.unlinkSync(path.join(root,rel));registro.push({archivo:rel,sha256});}
 fs.writeFileSync(path.join(respaldo,'REGISTRO-R5.json'),JSON.stringify({suites:faltantes.map(x=>x[0]),resguardados:registro},null,2));
 console.log('Registro actualizado sin reemplazar otras entradas. Auxiliares resguardados fuera de la instalación.');
 console.log('Resguardo: '+path.basename(respaldo)+' (carpeta hermana de la instalación).');
 console.log('No se tocó la raíz de datos, modelos, proyectos ni historial. Ahora ejecutá npm run build y npm run validar.');
}catch(e){console.error('Aplicación incompleta; los archivos copiados permanecen en el resguardo. No se declara éxito.');throw e;}
