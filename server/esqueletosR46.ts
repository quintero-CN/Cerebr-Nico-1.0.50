import {registerToolPack} from '../src/engine/toolRegistry';
import {componerEsqueleto,contextoEsqueletosR46} from '../src/engine/compositorEsqueletosR46';
import {RESUMEN_CATALOGO} from '../src/engine/catalogoEsqueletosR46';
export {contextoEsqueletosR46};
export function registrarEsqueletosR46(){
 registerToolPack({id:'esqueletos-r46',label:'Esqueletos del motor',description:'Estructuras completas de juegos y apps con dependencias verificadas',tools:[{name:'componer_esqueleto',pack:'core',description:'Compone una obra completa (módulos, contratos, manifiesto) a partir del pedido. Úsalo antes de escribir un juego o app. Plantillas disponibles: catalogo-esqueletos. Adapta luego config.js y lo pedido sin romper imports.',parameters:{type:'object',properties:{pedido:{type:'string',description:'Pedido del usuario en sus palabras'},plantillas:{type:'array',items:{type:'string'},description:'Ids explícitos; si se omite se infieren del pedido. Para listar, usa pedido catalogo-esqueletos'},titulo:{type:'string'},clave:{type:'string',description:'Clave única de almacenamiento'}},required:['pedido']},requires:{sandbox:true},cheap:true}]});
}
export function ejecutarEsqueletoTool(args:any):string{
 if(String(args?.plantillas?.[0]||'')==='catalogo-esqueletos'||String(args?.pedido||'')==='catalogo-esqueletos')return JSON.stringify({ok:true,catalogo:RESUMEN_CATALOGO()});
 return JSON.stringify(componerEsqueleto({pedido:args?.pedido,ids:Array.isArray(args?.plantillas)?args.plantillas:undefined,titulo:args?.titulo,clave:args?.clave}));
}
