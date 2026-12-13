const fs=require('node:fs'),path=require('node:path');
const raiz=process.argv[2];if(!raiz){console.error('Pasa la carpeta raíz del proyecto.');process.exit(1);}
const dir=path.join(raiz,'server');const nombres=fs.readdirSync(dir).filter(n=>/\(\d+\)|\.antes-|\.bak$/i.test(n));
for(const n of nombres)console.log((n.endsWith('.ts')?'DUPLICADO .ts: puede entrar en TypeScript':'RESPALDO: no es el archivo .ts activo')+' — '+n);
console.log('Sólo listado: no se borró ni movió nada.');
