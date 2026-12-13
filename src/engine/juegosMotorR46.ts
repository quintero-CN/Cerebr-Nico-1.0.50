/** Motor de simulación 2D para recetas R46. Cada modo define reglas, no sólo títulos. */
export const SIMULACION = String.raw`import { solapan, limitar, crearAzar } from '../base/geometria.js';
export function crearSimulacion(config) {
  const azar=crearAzar(config.semilla), W=960,H=540;
  let t=0,puntos=0,vida=3,fin=false,ganado=false,turno=0;
  let jugador={x:80,y:260,w:24,h:24,vx:0,vy:0}, elementos=[], tiros=[], celdas=[], seleccion=null, resolverEn=0;
  let serpiente=[{x:4,y:4}], direccion={x:1,y:0}, deuda=0, comida={x:10,y:8};
  let pelota={x:480,y:270,vx:220,vy:150,w:12,h:12}, pala={x:30,y:210,w:16,h:110};
  const modo=config.modo;
  function enemigo(x,y,w=24,h=24) { return {x,y,w,h,vx:-80-azar()*80,vy:0}; }
  if(modo==='plataformas') elementos=[{x:0,y:500,w:960,h:40},{x:230,y:410,w:160,h:20},{x:500,y:330,w:160,h:20},{x:770,y:250,w:150,h:20}];
  if(modo==='laberinto') elementos=[{x:180,y:0,w:30,h:380},{x:360,y:160,w:30,h:380},{x:540,y:0,w:30,h:380},{x:720,y:160,w:30,h:380}];
  if(modo==='ladrillos') elementos=Array.from({length:24},(_,i)=>({x:80+(i%8)*100,y:50+Math.floor(i/8)*30,w:90,h:20}));
  if(modo==='memoria') {const valores=[0,0,1,1,2,2,3,3,4,4,5,5]; for(let i=valores.length-1;i>0;i--){const j=Math.floor(azar()*(i+1));[valores[i],valores[j]]=[valores[j],valores[i]];} celdas=valores.map(v=>({v,abierta:false,resuelta:false}));}
  if(modo==='puzzle') {celdas=[1,2,3,4,5,6,7,8,0]; let hueco=8; for(let n=0;n<60;n++){const vecinos=[hueco-3,hueco+3,hueco%3? hueco-1:-1,hueco%3<2?hueco+1:-1].filter(i=>i>=0&&i<9);const j=vecinos[Math.floor(azar()*vecinos.length)];[celdas[hueco],celdas[j]]=[celdas[j],celdas[hueco]];hueco=j;}}
  function perder(){vida--;jugador.x=80;jugador.y=260;if(vida<=0){fin=true;ganado=false;}}
  function ganar(){fin=true;ganado=true;}
  function disparar(){tiros.push({x:jugador.x+20,y:jugador.y+8,w:12,h:5,vx:450});}
  function mover(dt,e){jugador.x=limitar(jugador.x+e.x*config.velocidad*dt,0,W-jugador.w);jugador.y=limitar(jugador.y+e.y*config.velocidad*dt,0,H-jugador.h);}
  function paso(dt,e){
    if(fin)return;t+=dt;
    if(modo==='puzzle'||modo==='memoria') {if(resolverEn&&t>=resolverEn){celdas.forEach(c=>{if(!c.resuelta)c.abierta=false;});resolverEn=0;}return;}
    if(modo==='serpiente') {
      if(Math.abs(e.x)>.5&&direccion.x===0)direccion={x:Math.sign(e.x),y:0};else if(Math.abs(e.y)>.5&&direccion.y===0)direccion={x:0,y:Math.sign(e.y)};
      deuda+=dt;if(deuda<.12)return;deuda-=.12;
      const cabeza={x:serpiente[0].x+direccion.x,y:serpiente[0].y+direccion.y};
      const come=cabeza.x===comida.x&&cabeza.y===comida.y;
      const cuerpo=come?serpiente:serpiente.slice(0,-1);
      if(cabeza.x<0||cabeza.x>=32||cabeza.y<0||cabeza.y>=18||cuerpo.some(p=>p.x===cabeza.x&&p.y===cabeza.y)){fin=true;return;}
      serpiente.unshift(cabeza);if(!come)serpiente.pop();else {puntos+=10;const libres=[];for(let y=0;y<18;y++)for(let x=0;x<32;x++)if(!serpiente.some(p=>p.x===x&&p.y===y))libres.push({x,y});if(!libres.length)ganar();else comida=libres[Math.floor(azar()*libres.length)];}return;
    }
    if(modo==='pong'||modo==='ladrillos') {
      pala=modo==='pong'?{...pala,y:limitar(pala.y+e.y*350*dt,0,H-pala.h)}:{x:limitar((pala.x||400)+e.x*350*dt,0,W-110),y:500,w:110,h:16};
      pelota.x+=pelota.vx*dt;pelota.y+=pelota.vy*dt;
      if(pelota.y<0){pelota.y=0;pelota.vy=Math.abs(pelota.vy);}if(modo==='pong'&&pelota.y>H-pelota.h){pelota.y=H-pelota.h;pelota.vy=-Math.abs(pelota.vy);}
      if(solapan(pelota,pala)){if(modo==='pong'){pelota.x=pala.x+pala.w;pelota.vx=Math.abs(pelota.vx);}else{pelota.y=pala.y-pelota.h;pelota.vy=-Math.abs(pelota.vy);}}
      if(modo==='pong') {if(pelota.x>W){pelota.vx=-Math.abs(pelota.vx);puntos++;}if(pelota.x<0){perder();pelota.x=480;pelota.vx=220;}if(puntos>=10)ganar();}
      else {if(pelota.x<0||pelota.x>W-pelota.w)pelota.vx*=-1;const hit=elementos.findIndex(b=>solapan(pelota,b));if(hit>=0){elementos.splice(hit,1);pelota.vy*=-1;puntos+=10;}if(pelota.y>H){perder();pelota={x:480,y:270,vx:220,vy:150,w:12,h:12};}if(!elementos.length)ganar();}return;
    }
    if(modo==='batalla') {if(e.pulsados.accion||e.pulsados.aceptar){turno++;puntos+=config.dano;if(puntos>=100)ganar();else if(turno%2===0)perder();}return;}
    if(modo==='ritmo') {if(e.pulsados.accion||e.pulsados.aceptar){const fase=t%1;if(fase<.12||fase>.88)puntos+=10;else puntos=Math.max(0,puntos-3);}if(t>=config.duracion){ganado=puntos>=config.meta;fin=true;}return;}
    if(modo==='plataformas') {
      const previo={...jugador};jugador.x=limitar(jugador.x+e.x*config.velocidad*dt,0,W-jugador.w);
      const suelo=elementos.some(b=>Math.abs(jugador.y+jugador.h-b.y)<2&&jugador.x+jugador.w>b.x&&jugador.x<b.x+b.w);
      if(e.pulsados.aceptar&&suelo)jugador.vy=-420;jugador.vy+=900*dt;jugador.y+=jugador.vy*dt;
      for(const b of elementos)if(solapan(jugador,b)&&previo.y+previo.h<=b.y+2&&jugador.vy>=0){jugador.y=b.y-jugador.h;jugador.vy=0;}
      if(jugador.y>H)perder();if(jugador.x>850&&jugador.y<260)ganar();return;
    }
    if(modo==='runner') {jugador.x=130;const suelo=jugador.y>=460;if(e.pulsados.aceptar&&suelo)jugador.vy=-450;jugador.vy+=1000*dt;jugador.y=Math.min(460,jugador.y+jugador.vy*dt);}
    else if(modo==='carreras') {jugador.x=limitar(jugador.x+e.x*config.velocidad*dt,180,750);jugador.y=420;}
    else if(modo==='laberinto') {const previo={...jugador};mover(dt,e);if(elementos.some(b=>solapan(jugador,b)))jugador=previo;if(jugador.x>900)ganar();return;}
    else mover(dt,e);
    if(['disparos','asteroides','defensa'].includes(modo)&&(e.pulsados.accion||e.pulsados.aceptar))disparar();
    deuda+=dt;if(deuda>(config.intervalo||1)){deuda=0;if(modo==='carreras')elementos.push({...enemigo(190+azar()*530,-30),vy:170,vx:0});else if(modo==='runner')elementos.push(enemigo(W,460));else if(modo==='asteroides')elementos.push({...enemigo(W,30+azar()*460,36,36),vy:(azar()-.5)*100});else elementos.push(enemigo(W,30+azar()*460));}
    for(const b of elementos){b.x+=b.vx*dt;b.y+=b.vy*dt;}
    for(const tiro of tiros)tiro.x+=tiro.vx*dt;
    for(const tiro of tiros){const hit=elementos.find(b=>!b.muerto&&solapan(tiro,b));if(hit){hit.muerto=true;tiro.muerto=true;puntos+=10;}}
    tiros=tiros.filter(b=>!b.muerto&&b.x<W);
    for(const b of elementos)if(!b.muerto&&solapan(jugador,b)){b.muerto=true;if(modo==='recoleccion'){puntos+=10;}else perder();}
    if(modo==='defensa')for(const b of elementos)if(b.x<0&&!b.muerto){b.muerto=true;perder();}
    elementos=elementos.filter(b=>!b.muerto&&b.x>-50&&b.y<H+50);
    if(['supervivencia','esquivar','carreras','runner'].includes(modo))puntos=Math.floor(t*10);
    if(puntos>=config.meta)ganar();
  }
  function elegir(indice){
    if(fin)return;
    if(modo==='puzzle'){const hueco=celdas.indexOf(0);if(indice>=0&&indice<9&&(Math.abs(indice-hueco)===3||(Math.floor(indice/3)===Math.floor(hueco/3)&&Math.abs(indice-hueco)===1))){[celdas[indice],celdas[hueco]]=[celdas[hueco],celdas[indice]];turno++;if(celdas.every((v,i)=>v===(i+1)%9)){puntos=Math.max(10,200-turno);ganar();}}}
    if(modo==='memoria'){const c=celdas[indice];if(!c||c.resuelta||c.abierta||resolverEn)return;c.abierta=true;if(seleccion===null){seleccion=indice;return;}turno++;if(c.v===celdas[seleccion].v){c.resuelta=true;celdas[seleccion].resuelta=true;puntos+=10;}else resolverEn=t+.8;seleccion=null;if(celdas.every(c=>c.resuelta))ganar();}
  }
  function dibujar(ctx){ctx.clearRect(0,0,W,H);ctx.fillStyle='#14273b';ctx.fillRect(0,0,W,H);
    if(modo==='memoria'||modo==='puzzle'){celdas.forEach((c,i)=>{const x=230+i%3*130,y=30+Math.floor(i/3)*120;ctx.fillStyle=modo==='memoria'?(c.resuelta?'#41b69c':'#325170'):'#325170';ctx.fillRect(x,y,110,100);ctx.fillStyle='#fff';ctx.font='28px system-ui';ctx.fillText(String(modo==='memoria'?(c.abierta||c.resuelta?c.v:'?'):c||''),x+45,y+60);});return;}
    if(modo==='serpiente'){ctx.fillStyle='#6be1e8';serpiente.forEach(p=>ctx.fillRect(p.x*30,p.y*30,28,28));ctx.fillStyle='#ffd36c';ctx.fillRect(comida.x*30,comida.y*30,28,28);return;}
    if(modo==='batalla'){ctx.fillStyle='#ffd36c';ctx.font='30px system-ui';ctx.fillText('Acción: atacar · Enemigo '+Math.max(0,100-puntos)+' de vida',140,230);return;}
    if(modo==='ritmo'){ctx.fillStyle='#ffd36c';ctx.fillRect((t%1)*900,240,20,60);ctx.strokeStyle='#6be1e8';ctx.strokeRect(0,230,100,80);return;}
    ctx.fillStyle='#ffd36c';elementos.forEach(b=>ctx.fillRect(b.x,b.y,b.w,b.h));ctx.fillStyle='#6be1e8';tiros.forEach(b=>ctx.fillRect(b.x,b.y,b.w,b.h));
    if(modo==='pong'||modo==='ladrillos'){ctx.fillRect(pala.x,pala.y,pala.w,pala.h);ctx.fillRect(pelota.x,pelota.y,pelota.w,pelota.h);}else ctx.fillRect(jugador.x,jugador.y,jugador.w,jugador.h);
  }
  return { paso,dibujar,elegir,get estado(){return {puntos,vida,fin,ganado,tiempo:t,turno};},get jugador(){return {...jugador};} };
}
`;
export const APP_JUEGO = String.raw`import { crearControlPC } from '../base/control-pc.js';
import { crearBucleJuego } from '../base/bucle-juego.js';
import { crearEventos } from '../base/eventos.js';
import { crearEstados, TRANSICIONES_PARTIDA } from '../base/estados.js';
import { crearGuardado } from '../base/guardado.js';
import { crearRecursos } from '../base/recursos.js';
import { elemento, boton } from '../base/ui.js';
import { crearSonido } from '../base/sonido.js';
import { crearSimulacion } from './simulacion.js';
export function montarJuego(root,config) {
  if(!root)throw new Error('Falta el contenedor de la partida.');const recursos=crearRecursos(),eventos=crearEventos();recursos.agregar(()=>eventos.destruir());
  root.className='motor-juego';root.replaceChildren();const titulo=elemento('h1',config.titulo),hud=elemento('p'),estadoUI=elemento('p'),indicacion=elemento('p','WASD/flechas: mover · Espacio: aceptar/saltar · E: acción · P: pausa. Haz clic en el juego para darle foco.');
  hud.setAttribute('role','status');estadoUI.setAttribute('role','status');const canvas=elemento('canvas');canvas.width=960;canvas.height=540;canvas.tabIndex=0;canvas.setAttribute('aria-label',config.titulo+' — área de juego');
  const controlesUI=elemento('nav');root.append(titulo,controlesUI,hud,estadoUI,indicacion,canvas);
  const maquina=crearEstados('inicio',TRANSICIONES_PARTIDA,eventos),audio=crearSonido();recursos.agregar(()=>audio.destruir());
  const guardado=crearGuardado({clave:config.clave,validar:d=>Number.isFinite(d.record)});const cargado=guardado.cargar({record:0});let record=cargado.datos.record||0;
  if(!cargado.ok)estadoUI.textContent=cargado.error;
  const control=crearControlPC({objetivo:canvas,alEstado:s=>{indicacion.textContent=s+' · WASD/flechas, Espacio, E y P';}});recursos.agregar(()=>control.destruir());
  let sim=crearSimulacion(config),ultimoPuntos=0;
  async function iniciar(){
    if(maquina.actual==='jugando'||maquina.actual==='pausa')maquina.cambiar('resultado');
    if(maquina.actual==='resultado')maquina.cambiar('inicio');
    sim=crearSimulacion(config);ultimoPuntos=0;maquina.cambiar('jugando');canvas.focus();await audio.activar();}
  function pausa(){if(maquina.actual==='jugando')maquina.cambiar('pausa');else if(maquina.actual==='pausa')maquina.cambiar('jugando');canvas.focus();}
  controlesUI.append(boton('Iniciar / reiniciar',iniciar),boton('Pausa / continuar',pausa));
  recursos.agregar(eventos.on('estado',({actual})=>{estadoUI.textContent=actual==='resultado'?(sim.estado.ganado?'Objetivo logrado':'Partida terminada'):actual;}));
  const click=e=>{canvas.focus();if(maquina.actual!=='jugando')return;const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)*960/b.width,y=(e.clientY-b.top)*540/b.height;const col=Math.floor((x-230)/130),fila=Math.floor((y-30)/120);if(x>=230&&col>=0&&col<3&&fila>=0&&fila<4)sim.elegir(fila*3+col);};canvas.addEventListener('click',click);recursos.agregar(()=>canvas.removeEventListener('click',click));
  const ocultar=()=>{if(document.hidden&&maquina.actual==='jugando')maquina.cambiar('pausa');if(!document.hidden)bucle.iniciar();};document.addEventListener('visibilitychange',ocultar);recursos.agregar(()=>document.removeEventListener('visibilitychange',ocultar));
  const bucle=crearBucleJuego({actualizar(dt){const entrada=control.leer();if(entrada.pulsados.pausa)pausa();if(maquina.actual==='jugando'){sim.paso(dt,entrada);const s=sim.estado;if(s.puntos>ultimoPuntos)audio.tono(660);ultimoPuntos=s.puntos;if(s.fin){maquina.cambiar('resultado');if(s.puntos>record){record=s.puntos;const g=guardado.guardar({record});if(!g.ok)estadoUI.textContent+=' · '+g.error;}}}const s=sim.estado;hud.textContent='Puntos '+s.puntos+' · Vida '+s.vida+' · Récord '+record+' · '+Math.floor(s.tiempo)+' s';},dibujar(){sim.dibujar(canvas.getContext('2d'));},alError(e){estadoUI.textContent=e.message;estadoUI.setAttribute('role','alert');}});
  // La simulación se pausa, el lector permanece vivo para poder reanudar con P.
  bucle.iniciar();recursos.agregar(()=>bucle.destruir());return {destruir:()=>recursos.destruir(),simulacion:()=>sim};
}
`;
