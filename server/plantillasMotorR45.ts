import {MANUAL_TEXTURAS,CARGADOR_TEXTURAS_THREE} from '../src/engine/manualTexturas';
import {MANUAL_CALIDAD_3D,MOVIMIENTO_3D} from '../src/engine/calidadJuegoR47';
import {registerToolPack} from '../src/engine/toolRegistry';
import {obtenerPlantillaMotor as obtenerBase,contextoPlantillasMotor as contextoBase} from '../src/engine/plantillasMotorR45';
import {RESUMEN_CATALOGO} from '../src/engine/catalogoEsqueletosR46';
import {MALLAS_3D_R14,CATALOGO_RECETAS_R14} from '../src/engine/motorMallasR14';
import {construirPlantillaCompleja,esPlantillaCompleja,resumenPlantillasComplejasR14,contextoPlantillasComplejasR14} from '../src/engine/catalogoPlantillasComplejasR14';

const IDS_COMPLEJOS = ['web-saas-panel','web-ecommerce','web-editorial','web-portal-cliente','web-landing-producto','juego-3d-tercera-persona','juego-3d-primera-persona','juego-3d-vehiculos','juego-3d-arena','mundo-3d-explorable'];
const MANUAL_COMPLEJO = '# Plantillas complejas R14\n\n## Web\n- web-saas-panel: panel con KPIs, gráfico, tabla, detalle y paleta Ctrl+K.\n- web-ecommerce: catálogo, stock, carrito persistente y checkout validado.\n- web-editorial: revista con rutas hash, progreso de lectura y guardados.\n- web-portal-cliente: proyectos, facturas, mensajes y pago simulado.\n- web-landing-producto: hero, planes, FAQ, testimonios y formulario.\n\n## Juegos 3D\n- juego-3d-tercera-persona: personaje articulado, cámara orbital y recolección.\n- juego-3d-primera-persona: pointer lock, movimiento y balizas.\n- juego-3d-vehiculos: dirección, inercia, ruedas y circuito.\n- juego-3d-arena: arena cerrada con objetivos y tiempo.\n- mundo-3d-explorable: base de exploración sin temporizador.\n\n## Mallas y texturas\n`mallas-3d` entrega un módulo con humanoide articulado, vehículo, árbol, edificio, cristal, UV por caja, texturas procedurales, LOD y memoria de rendimiento. No descarga assets: el GLB es opcional y debe existir GLTFLoader.\n\n## Límites\nLas plantillas son prototipos complejos y editables, no productos terminados. Los datos son de demostración. No prometas backend, autenticación, pagos ni FPS sin implementarlo y medirlo.\n';

export function obtenerPlantillaMotor(id:string){
 if(id==='manual-texturas')return {ok:true,id,version:'R47',manual:MANUAL_TEXTURAS};
 if(id==='manual-calidad-3d')return {ok:true,id,version:'R47',manual:MANUAL_CALIDAD_3D};
 if(id==='movimiento-3d')return {ok:true,id,version:'R47',archivos:[{ruta:'src/base/movimiento-3d.js',contenido:MOVIMIENTO_3D}],requiereIntegracion:true};
 if(id==='textura-three')return {ok:true,id,version:'R47',archivos:[{ruta:'src/base/texturas-three.js',contenido:CARGADOR_TEXTURAS_THREE}],requiereIntegracion:true};
 if(id==='catalogo-complejo')return {ok:true,id,version:'R14',catalogo:resumenPlantillasComplejasR14(),manual:MANUAL_COMPLEJO};
 if(id==='manual-plantillas-complejas')return {ok:true,id,version:'R14',manual:MANUAL_COMPLEJO};
 if(id==='mallas-3d')return {ok:true,id,version:'R14',archivos:[{ruta:'src/mallas.js',contenido:MALLAS_3D_R14}],recetas:CATALOGO_RECETAS_R14,requiereIntegracion:true,instrucciones:'Copiá src/mallas.js junto a main.js. Importá crearHumanoide, crearVehiculo, crearArbol, crearEdificio, crearCristal, crearLOD y crearTexturaProcedural. Usá texturas procedurales o PNG propios; no hotlinkees URLs. El GLB es opcional.'};
 if(esPlantillaCompleja(id))return construirPlantillaCompleja(id);
 if(id==='catalogo-esqueletos')return {ok:true,catalogo:RESUMEN_CATALOGO(),complejas:resumenPlantillasComplejasR14()};
 return obtenerBase(id);
}

export function contextoPlantillasMotor(texto:string){return contextoBase(texto)+contextoPlantillasComplejasR14(texto);}

export function registrarPlantillasMotor(){registerToolPack({id:'plantillas-r45',label:'Plantillas del motor',description:'Herramientas del núcleo',tools:[{name:'obtener_plantilla_motor',pack:'core',description:'Devuelve manuales y plantillas completas. Web compleja: web-saas-panel, web-ecommerce, web-editorial, web-portal-cliente, web-landing-producto. Juego 3D: juego-3d-tercera-persona, juego-3d-primera-persona, juego-3d-vehiculos, juego-3d-arena, mundo-3d-explorable. Mallas/texturas: mallas-3d. Catálogo: catalogo-complejo. También manual-texturas, manual-calidad-3d, movimiento-3d, textura-three, control-pc, bucle-juego, formulario-app y catalogo-esqueletos. Para 3D no sustituyas por 2D; declarí assets y medí FPS.',parameters:{type:'object',properties:{id:{type:'string',enum:['control-pc','bucle-juego','formulario-app','catalogo-esqueletos','catalogo-complejo','manual-plantillas-complejas','manual-texturas','manual-calidad-3d','movimiento-3d','textura-three','mallas-3d',...IDS_COMPLEJOS]}},required:['id']},requires:{sandbox:true},cheap:true}]});}
