'use strict';
const path=require('node:path');
const MARKER='cerebronico-raiz.json';
function resolverRaizEstableR32(config,root,env={}) {
 if(!config || config.formato!==1 || config.producto!=='CerebroNico' || config.app!=='app' || config.datos!=='data')throw Error('Configuración de raíz estable inválida.');
 if(!path.isAbsolute(root))throw Error('La raíz estable debe ser absoluta.');
 const install=path.join(root,'app'),data=path.join(root,'data');
 for(const [k,want] of [['CN_INSTALL_ROOT',install],['PROJECT_DIR',data],['CN_PROJECT_DIR',data],['CN_DATA_ROOT',data],['CEREBRONICO_DATOS',data]]) {
  const got=String(env[k]||'').trim();
  if(got && path.resolve(got).toLowerCase()!==path.resolve(want).toLowerCase())throw Error('Configuración contradictoria en '+k+'. No se inicia sobre otra raíz.');
 }
 return {raiz:root,app:install,datos:data};
}
module.exports={MARKER,resolverRaizEstableR32};
