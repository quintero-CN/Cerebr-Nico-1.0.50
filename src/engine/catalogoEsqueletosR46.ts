import type {Esqueleto} from './esqueletosTipos';
import {CONTROL_PC,BUCLE_JUEGO,FORMULARIO_APP} from './plantillasMotorR45';
import * as H from './huesosMotorR46';
import {SIMULACION,APP_JUEGO} from './juegosMotorR46';
import {REPOSITORIO,DOMINIO,APP_GESTION} from './appsMotorR46';
const archivo=(ruta:string,contenido:string)=>({ruta,contenido});
const base=(id:string,titulo:string,contenido:string,contratos:string[],requiere:string[]=[]):Esqueleto=>({id,tipo:'base',titulo,version:'1.0.0',requiere,archivos:[archivo('src/base/'+id+'.js',contenido)],contratos,config:['Se conservan firmas e imports. El modelo adapta opciones en config.js.'],marcadores:[],pruebas:['Importa sin dependencias externas.','Destruir libera sus recursos.']});
const BASES:Esqueleto[]=[
 base('eventos','Bus de eventos con desuscripción',H.EVENTOS,['on(nombre,fn) → cancelar','emit(nombre,dato)','destruir()']),
 base('estados','Máquina de estados y ciclo de partida',H.ESTADOS,['crearEstados(inicial,transiciones,eventos)','actual','cambiar(siguiente)'],['eventos']),
 base('guardado','Persistencia versionada con respaldo y validación',H.GUARDADO,['cargar(defecto) → {ok,datos,error}','guardar(datos) → {ok,error}']),
 base('recursos','Ciclo de vida y liberación ordenada',H.RECURSOS,['agregar(limpieza)','destruir() → errores']),
 base('ui','Elementos seguros, mensajes y diálogos accesibles',H.UI,['elemento(tag,texto)','boton(texto,accion)','crearDialogo({titulo,construir})']),
 base('api','Cliente HTTP cancelable sin reintentos de escritura',H.API,['pedir(ruta,{method,datos,signal})','destruir()']),
 base('tabla','Consulta, filtro, orden y paginación sin mutar datos',H.TABLA,['consultarTabla(filas,opciones) → {filas,total,pagina,paginas}']),
 base('sonido','Audio desbloqueado por gesto y limpieza',H.SONIDO,['activar()','tono(frecuencia,duracion)','volumen(v)','destruir()']),
 base('geometria','Colisiones AABB, cámara suave y azar reproducible',H.GEOMETRIA,['solapan(a,b)','limitar(v,min,max)','crearCamara(opciones)','crearAzar(semilla)'])
];
const juegos=[
 ['recoleccion','Exploración y recolección','Recoge objetivos móviles evitando salir de la zona.'],
 ['plataformas','Plataformas con salto y gravedad','Cruza plataformas y llega al extremo elevado.'],
 ['runner','Runner lateral con obstáculos','Salta obstáculos; el tiempo aumenta la puntuación.'],
 ['carreras','Carreras arcade con tráfico','Esquiva tráfico dentro de los límites de pista.'],
 ['disparos','Disparos laterales con proyectiles','Apunta con movimiento y dispara a enemigos.'],
 ['asteroides','Arena de asteroides','Destruye cuerpos que entran desde el borde.'],
 ['serpiente','Serpiente en cuadrícula','Crece, evita paredes y el propio cuerpo.'],
 ['ladrillos','Rompe-ladrillos','Pala, rebotes, bloques destructibles y vidas.'],
 ['pong','Pong de resistencia','Devuelve la pelota y llega a diez puntos.'],
 ['laberinto','Laberinto con paredes','Navega corredores sin atravesar obstáculos.'],
 ['puzzle','Rompecabezas deslizante','Tablero 3×3 mezclado por movimientos legales.'],
 ['memoria','Parejas de memoria','Selecciona parejas con demora antes de ocultarlas.'],
 ['defensa','Defensa de una línea','Impide que enemigos lleguen al borde de la base.'],
 ['batalla','Batalla por turnos','Acciones discretas, daño y respuesta del adversario.'],
 ['ritmo','Ritmo y precisión temporal','Pulsa en la ventana del compás; evalúa aciertos.']
];
const JUEGOS:Esqueleto[]=juegos.map(([modo,titulo,reglas])=>{
 const config={titulo:'{{TITULO}}',clave:'{{CLAVE}}',modo,velocidad:240,semilla:42,meta:['pong','ladrillos','memoria','puzzle','laberinto','plataformas'].includes(modo)?100:200,intervalo:modo==='asteroides'?.5:modo==='defensa'?1.4:1,duracion:30,dano:25};
 return {id:'juego-'+modo,tipo:'juego',titulo,version:'1.0.0',requiere:['eventos','estados','guardado','recursos','ui','sonido','geometria'],archivos:[archivo('src/base/control-pc.js',CONTROL_PC),archivo('src/base/bucle-juego.js',BUCLE_JUEGO),archivo('src/juego/simulacion.js',SIMULACION),archivo('src/juego/app.js',APP_JUEGO),archivo('src/config.js','export const CONFIG = '+JSON.stringify(config,null,2)+';\n'),archivo('src/main.js',"import {CONFIG} from './config.js';\nimport {montarJuego} from './juego/app.js';\nexport const iniciar = root => montarJuego(root,CONFIG);\n")],contratos:['entrada → iniciar(root) → {destruir,simulacion}','control.leer() → x,y,botones,pulsados','sim.paso(dt,entrada)','sim.dibujar(ctx)','sim.estado → puntos,vida,fin,ganado,tiempo',reglas],config:['titulo y clave propios','velocidad, semilla, meta e intervalo','reglas, dificultad, arte y distribución','conservar lector de control durante la pausa'],marcadores:['TITULO','CLAVE'],pruebas:['Arranque, pausa, reanudación y reinicio sin duplicar RAF.','Teclado/mando no capturan formularios.','Victoria/derrota respetan las reglas.','Prueba visual y hardware quedan para el proyecto real.']};
});
type Campo={nombre:string;etiqueta:string;tipo?:string;requerido?:boolean;opciones?:string[];minimo?:number;maximoNumero?:number;unico?:boolean;defecto?:string};
const texto=(nombre:string,etiqueta:string,unico=false):Campo=>({nombre,etiqueta,tipo:'text',requerido:true,unico});
const numero=(nombre:string,etiqueta:string,minimo=0):Campo=>({nombre,etiqueta,tipo:'number',requerido:true,minimo});
const fecha=(nombre='fecha',etiqueta='Fecha'):Campo=>({nombre,etiqueta,tipo:'date',requerido:true});
const opciones=(nombre:string,etiqueta:string,values:string[]):Campo=>({nombre,etiqueta,tipo:'text',requerido:true,opciones:values});
const apps:Array<{tipo:string;titulo:string;campos:Campo[];regla:string;vista?:string}>=[
 {tipo:'crud',titulo:'Gestión de registros',campos:[texto('nombre','Nombre'),texto('categoria','Categoría'),opciones('estado','Estado',['activo','archivado'])],regla:'Crear, editar, filtrar, confirmar eliminación y guardar.'},
 {tipo:'inventario',titulo:'Inventario y existencias',campos:[texto('codigo','Código',true),texto('producto','Producto'),numero('stock','Existencias'),numero('precio','Precio unitario')],regla:'Código único, stock no negativo y valor total en centavos.'},
 {tipo:'tareas',titulo:'Tareas por prioridad',campos:[texto('titulo','Tarea'),opciones('prioridad','Prioridad',['baja','media','alta']),opciones('estado','Estado',['pendiente','en curso','terminada']),fecha('vencimiento','Vencimiento')],regla:'Estados y vencimientos explícitos.',vista:'kanban'},
 {tipo:'agenda',titulo:'Agenda de eventos',campos:[texto('titulo','Evento'),fecha(),texto('hora','Hora'),texto('lugar','Lugar')],regla:'Eventos fechados; lista ordenable, no integración de calendario externa.'},
 {tipo:'catalogo',titulo:'Catálogo de productos',campos:[texto('producto','Producto'),texto('categoria','Categoría'),numero('precio','Precio'),opciones('estado','Disponibilidad',['disponible','agotado'])],regla:'Búsqueda y disponibilidad sin inventar existencias.'},
 {tipo:'contactos',titulo:'Contactos y relaciones',campos:[texto('nombre','Nombre'),{nombre:'correo',etiqueta:'Correo',tipo:'email',requerido:true,unico:true},texto('empresa','Empresa')],regla:'Correo validado y único; datos guardados sólo localmente.'},
 {tipo:'finanzas',titulo:'Registro de ingresos y gastos',campos:[texto('concepto','Concepto'),opciones('tipo','Tipo',['ingreso','gasto']),numero('importe','Importe'),fecha()],regla:'Balance por signo y suma en centavos; no asesoría financiera.'},
 {tipo:'presupuesto',titulo:'Presupuesto por partidas',campos:[texto('concepto','Partida'),numero('cantidad','Cantidad'),numero('precio','Precio unitario')],regla:'Total calculado por cantidad × precio.'},
 {tipo:'reservas',titulo:'Reservas de recursos',campos:[texto('cliente','Cliente'),texto('recurso','Recurso'),fecha(),opciones('estado','Estado',['confirmada','cancelada'])],regla:'Evita doble reserva del mismo recurso/fecha.'},
 {tipo:'kanban',titulo:'Tablero de trabajo',campos:[texto('titulo','Tarjeta'),texto('responsable','Responsable'),opciones('estado','Estado',['pendiente','en curso','revision','terminada'])],regla:'Tarjetas agrupadas por estado; edición por teclado.',vista:'kanban'},
 {tipo:'incidencias',titulo:'Seguimiento de incidencias',campos:[texto('titulo','Incidencia'),opciones('severidad','Severidad',['baja','media','alta','critica']),opciones('estado','Estado',['abierta','en analisis','resuelta'])],regla:'Severidad y ciclo de resolución sin tickets ficticios.',vista:'kanban'},
 {tipo:'notas',titulo:'Notas clasificadas',campos:[texto('titulo','Título'),texto('contenido','Contenido'),texto('etiqueta','Etiqueta')],regla:'Texto plano seguro, edición y exportación.'},
 {tipo:'habitos',titulo:'Registro de hábitos',campos:[texto('habito','Hábito'),fecha(),numero('cantidad','Cantidad')],regla:'Registro por fecha; no inferir una racha sin datos.'},
 {tipo:'lecturas',titulo:'Biblioteca de lecturas',campos:[texto('titulo','Título'),texto('autor','Autor'),opciones('estado','Estado',['por leer','leyendo','leido']),numero('paginas','Páginas')],regla:'Estados de lectura y orden por autor.'},
 {tipo:'asistencia',titulo:'Control de asistencia',campos:[texto('persona','Persona'),fecha(),opciones('estado','Estado',['presente','ausente','justificado'])],regla:'Registro diario, sin biometría ni identificación automática.'},
 {tipo:'encuesta',titulo:'Respuestas de encuesta',campos:[texto('respuesta','Respuesta'),opciones('valoracion','Valoración',['1','2','3','4','5']),texto('comentario','Comentario')],regla:'Recopilación local; no simular envío a otros usuarios.'},
 {tipo:'pedidos',titulo:'Pedidos y entregas',campos:[texto('numero','Número',true),texto('cliente','Cliente'),numero('importe','Importe'),opciones('estado','Estado',['nuevo','preparando','enviado','entregado'])],regla:'Número único y seguimiento; no pasarela de pago.',vista:'kanban'},
 {tipo:'panel',titulo:'Panel de indicadores',campos:[texto('indicador','Indicador'),numero('valor','Valor',-1e12),fecha(),texto('fuente','Fuente')],regla:'Fuente explícita, datos vacíos hasta cargarlos; ningún KPI inventado.'}
];
const APPS:Esqueleto[]=apps.map(a=>({id:'app-'+a.tipo,tipo:'app',titulo:a.titulo,version:'1.0.0',requiere:['eventos','guardado','recursos','ui','tabla','api'],archivos:[archivo('src/base/formulario-app.js',FORMULARIO_APP),archivo('src/app/repositorio.js',REPOSITORIO),archivo('src/app/dominio.js',DOMINIO),archivo('src/app/app.js',APP_GESTION),archivo('src/config.js','export const CONFIG = '+JSON.stringify({titulo:'{{TITULO}}',clave:'{{CLAVE}}',tipo:a.tipo,campos:a.campos,vista:a.vista||'tabla'},null,2)+';\n'),archivo('src/main.js',"import {CONFIG} from './config.js';\nimport {montarApp} from './app/app.js';\nexport const iniciar = root => montarApp(root,CONFIG);\n")],contratos:['entrada → iniciar(root) → {destruir,repo}','repo.listar/guardar/eliminar','validarRegistro(datos,filas,id,config)','guardado transaccional: no muta si falla persistencia',a.regla],config:['campos, reglas, filtros y vista','clave propia de almacenamiento','repositorio local reemplazable por API explícita','modelo de datos y estados según el pedido'],marcadores:['TITULO','CLAVE'],pruebas:['CRUD y validación por dominio.','Filtro, paginación y estados vacíos.','Guardado fallido no pierde ni sustituye datos.','Texto se inserta con textContent; CSV neutraliza fórmulas.','Prueba navegador, accesibilidad y servidor según proyecto real.']}));
export const CATALOGO_ESQUELETOS:Esqueleto[]=[...BASES,...JUEGOS,...APPS];
export const RESUMEN_CATALOGO=()=>CATALOGO_ESQUELETOS.map(({id,tipo,titulo,requiere,contratos,config})=>({id,tipo,titulo,requiere,contratos,config}));
