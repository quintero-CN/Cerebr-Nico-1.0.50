export const REPOSITORIO = String.raw`export function crearRepositorio({ guardado, validar }) {
  const carga=guardado.cargar([]);let filas=carga.datos;const errorInicial=carga.ok?'':carga.error;
  function transaccion(siguiente){if(errorInicial)throw new Error(errorInicial+' Revisa el respaldo antes de escribir.');const g=guardado.guardar(siguiente);if(!g.ok)throw new Error(g.error);filas=siguiente;return filas;}
  function guardar(datos,id){const errores=validar(datos,filas,id);if(Object.keys(errores).length)return {ok:false,errores};
    const nueva={...datos,id:id||globalThis.crypto.randomUUID(),actualizado:new Date().toISOString()};
    const siguiente=id?filas.map(f=>f.id===id?nueva:f):[...filas,nueva];if(id&&!filas.some(f=>f.id===id))return {ok:false,errores:{general:'El registro ya no existe.'}};
    transaccion(siguiente);return {ok:true,registro:nueva};}
  function eliminar(id){if(!filas.some(f=>f.id===id))return false;transaccion(filas.filter(f=>f.id!==id));return true;}
  return {listar:()=>filas.map(f=>({...f})),guardar,eliminar,errorInicial};
}
`;
export const DOMINIO = String.raw`import { validarFormulario } from '../base/formulario-app.js';
export function validarRegistro(datos, filas, id, config) {
  const reglas=Object.fromEntries(config.campos.map(c=>[c.nombre,{requerido:c.requerido,maximo:c.maximo||160,tipo:c.tipo}]));
  const errores=validarFormulario(datos,reglas).errores;
  for(const c of config.campos){const valor=datos[c.nombre];if(c.tipo==='number'&&String(valor??'').trim()!==''){const n=Number(valor);if(!Number.isFinite(n)||n<(c.minimo??-Infinity)||n>(c.maximoNumero??Infinity))errores[c.nombre]='Número fuera de rango.';}
    if(c.tipo==='date'&&valor&&(!/^\d{4}-\d{2}-\d{2}$/.test(valor)||!Number.isFinite(Date.parse(valor))||new Date(valor).toISOString().slice(0,10)!==valor))errores[c.nombre]='Fecha inválida.';
    if(c.opciones&&!c.opciones.includes(valor))errores[c.nombre]='Selecciona una opción válida.';
    if(c.unico&&filas.some(f=>f.id!==id&&String(f[c.nombre]).trim().toLowerCase()===String(valor).trim().toLowerCase()))errores[c.nombre]='Este valor ya existe.';
  }
  if(config.tipo==='reservas'&&datos.fecha&&datos.recurso&&filas.some(f=>f.id!==id&&f.fecha===datos.fecha&&f.recurso===datos.recurso&&f.estado!=='cancelada'))errores.fecha='El recurso ya está reservado para esa fecha.';
  return errores;
}
export function calcularIndicadores(filas,config){const r={registros:filas.length};for(const c of config.campos.filter(c=>c.tipo==='number'))r[c.etiqueta]=filas.reduce((s,f)=>s+(Number(f[c.nombre])||0),0);
  if(config.tipo==='presupuesto')r['Importe estimado']=filas.reduce((s,f)=>s+Math.round(Number(f.precio)*100)*Number(f.cantidad),0)/100;
  if(config.tipo==='inventario')r['Valor de existencias']=filas.reduce((s,f)=>s+Math.round(Number(f.precio)*100)*Number(f.stock),0)/100;
  if(config.tipo==='finanzas')r['Balance']=filas.reduce((s,f)=>s+Math.round(Number(f.importe)*100)*(f.tipo==='ingreso'?1:-1),0)/100;
  return r;
}
export function exportarCsv(filas,campos){const seguro=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};return [campos.map(c=>seguro(c.etiqueta)).join(','),...filas.map(f=>campos.map(c=>seguro(f[c.nombre])).join(','))].join('\r\n');}
`;
export const APP_GESTION = String.raw`import { crearGuardado } from '../base/guardado.js';
import { crearEventos } from '../base/eventos.js';
import { crearRecursos } from '../base/recursos.js';
import { elemento,boton,crearDialogo } from '../base/ui.js';
import { consultarTabla } from '../base/tabla.js';
import { crearRepositorio } from './repositorio.js';
import { validarRegistro,calcularIndicadores,exportarCsv } from './dominio.js';
export function montarApp(root,config) {
  if(!root)throw new Error('Falta contenedor.');root.className='motor-app';root.replaceChildren();const recursos=crearRecursos(),eventos=crearEventos();recursos.agregar(()=>eventos.destruir());
  const guardado=crearGuardado({clave:config.clave,validar:filas=>Array.isArray(filas)&&filas.every(f=>f&&typeof f.id==='string'&&Object.keys(validarRegistro(f,[],f.id,config)).length===0)});
  const repo=crearRepositorio({guardado,validar:(d,f,id)=>validarRegistro(d,f,id,config)});
  const cabecera=elemento('header'),aviso=elemento('p','Almacenamiento local en este navegador. No es una cuenta compartida ni una base remota.'),estado=elemento('p'),metricas=elemento('div','','metricas'),acciones=elemento('nav'),contenido=elemento('div');estado.setAttribute('role','status');
  const buscar=elemento('input');buscar.type='search';buscar.setAttribute('aria-label','Buscar registros');buscar.placeholder='Buscar…';let q='',pagina=1,orden=config.campos[0].nombre;const selector=elemento('select');selector.setAttribute('aria-label','Ordenar por');config.campos.forEach(c=>{const o=elemento('option',c.etiqueta);o.value=c.nombre;selector.append(o);});
  cabecera.append(elemento('h1',config.titulo));acciones.append(boton('Nuevo registro',()=>editar()),buscar,selector,boton('Exportar CSV',descargar));root.append(cabecera,aviso,acciones,estado,metricas,contenido);
  function mostrarError(e){estado.textContent=e.message||String(e);estado.setAttribute('role','alert');}
  function editar(registro){const valores={};const dialogo=crearDialogo({titulo:registro?'Editar registro':'Nuevo registro',construir(d){const form=elemento('form'),error=elemento('p');error.setAttribute('role','alert');
    config.campos.forEach(c=>{const label=elemento('label',c.etiqueta),input=elemento(c.opciones?'select':'input');if(c.opciones)c.opciones.forEach(v=>{const o=elemento('option',v);o.value=v;input.append(o);});else input.type=['number','date','email'].includes(c.tipo)?c.tipo:'text';input.name=c.nombre;input.required=!!c.requerido;if(c.tipo==='number'){input.step=c.paso||'any';if(c.minimo!==undefined)input.min=c.minimo;}input.value=registro?.[c.nombre]??c.defecto??c.opciones?.[0]??'';label.append(input);form.append(label);valores[c.nombre]=input;});
    const guardar=elemento('button','Guardar');guardar.type='submit';form.append(error,guardar);form.addEventListener('submit',e=>{e.preventDefault();const datos=Object.fromEntries(Object.entries(valores).map(([n,input])=>[n,input.value.trim()]));try{const r=repo.guardar(datos,registro?.id);if(!r.ok){error.textContent=Object.entries(r.errores).map(([k,v])=>k+': '+v).join(' · ');return;}dialogo.close();eventos.emit('datos');estado.textContent='Registro guardado.';}catch(e){error.textContent=e.message;}});d.append(form);}});}
  function borrar(registro){const d=crearDialogo({titulo:'Confirmar eliminación',construir(c){c.append(elemento('p','Se eliminará este registro. Se conserva un respaldo del guardado anterior.'),boton('Eliminar',()=>{try{repo.eliminar(registro.id);d.close();eventos.emit('datos');estado.textContent='Registro eliminado.';}catch(e){mostrarError(e);}}));}});}
  function descargar(){const csv=exportarCsv(repo.listar(),config.campos),url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=elemento('a');a.href=url;a.download=config.tipo+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function render(){const filas=repo.listar();metricas.replaceChildren();for(const [nombre,v]of Object.entries(calcularIndicadores(filas,config)))metricas.append(elemento('p',nombre+': '+v));
    const r=consultarTabla(filas,{buscar:q,pagina,campo:orden});pagina=r.pagina;contenido.replaceChildren();
    if(!r.total){contenido.append(elemento('p',q?'No hay coincidencias.':'Todavía no hay registros. Crea el primero.'));return;}
    const tabla=elemento('table'),thead=elemento('thead'),tr=elemento('tr');config.campos.forEach(c=>{const th=elemento('th',c.etiqueta);th.scope='col';tr.append(th);});tr.append(elemento('th','Acciones'));thead.append(tr);tabla.append(thead);const tbody=elemento('tbody');
    for(const f of r.filas){const row=elemento('tr');config.campos.forEach(c=>row.append(elemento('td',String(f[c.nombre]??''))));const cell=elemento('td');cell.append(boton('Editar',()=>editar(f)),boton('Eliminar',()=>borrar(f)));row.append(cell);tbody.append(row);}tabla.append(tbody);contenido.append(tabla);
    const nav=elemento('nav'),prev=boton('Anterior',()=>{pagina--;render();}),next=boton('Siguiente',()=>{pagina++;render();});prev.disabled=pagina===1;next.disabled=pagina===r.paginas;nav.append(prev,elemento('span','Página '+pagina+' / '+r.paginas),next);contenido.append(nav);
    const campoEstado=config.campos.find(c=>c.nombre==='estado');if(config.vista==='kanban'&&campoEstado?.opciones){const tablero=elemento('section');tablero.setAttribute('aria-label','Tablero por estado');for(const v of campoEstado.opciones){const col=elemento('section');col.append(elemento('h2',v));filas.filter(f=>f.estado===v).forEach(f=>col.append(boton(String(f[config.campos[0].nombre]),()=>editar(f))));tablero.append(col);}contenido.append(tablero);}
  }
  const onBuscar=()=>{q=buscar.value;pagina=1;render();},onOrden=()=>{orden=selector.value;render();};buscar.addEventListener('input',onBuscar);selector.addEventListener('change',onOrden);recursos.agregar(()=>buscar.removeEventListener('input',onBuscar));recursos.agregar(()=>selector.removeEventListener('change',onOrden));recursos.agregar(eventos.on('datos',render));render();if(repo.errorInicial)mostrarError(repo.errorInicial);
  return {destruir(){recursos.destruir();root.replaceChildren();},repo};
}
`;
