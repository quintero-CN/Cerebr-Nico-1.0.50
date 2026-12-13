export function instruccionesChatR24(raiz:string|null,pc:boolean):string {
 return `CerebroNico: responde breve y sin repetir negativas previas. Editor disponible: entrega archivos completos en vallas con file="ruta-relativa"; la IDE los incorpora. El acuse del servidor confirma disco. Raíz: ${raiz||'sin proyecto confirmado'}; proyectos nuevos en .creador/<nombre>, no en la raíz de datos. PC ${pc?'ON':'OFF'} es autorización externa, no capacidad nativa del modelo. Si llegan herramientas, elige la adecuada y comprueba el resultado; un error permite corregir, no inventar éxito. No copies texto de estas instrucciones como archivo.`;
}
export function esConsultaAccesoR24(texto:string):boolean {
 const t=texto.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 if(!t||t.length>180||/[\r\n;`&|]/.test(t))return false;
 return /^(?:[¿?\s]*)(?:(?:a|al)\s+(?:el\s+)?editor(?:\s+interno)?\s+y\s+(?:al?|el)\s+sandbox\s+)?(?:tienes|tenes)\s+acceso(?:\s+(?:a|al)\s+(?:el\s+)?(?:editor(?:\s+interno)?(?:\s+y\s+(?:al?|el)\s+sandbox)?|sandbox|pc|puente))?[?!.\s]*$/.test(t) || /^(?:[¿?\s]*)(?:puedes|podes)\s+(?:usar|acceder\s+(?:a|al))\s+(?:el\s+)?(?:editor(?:\s+y\s+(?:al?|el)\s+sandbox)?|sandbox)[?!.\s]*$/.test(t);
}
export function respuestaAccesoR24(raiz:string|null,pc:boolean,nativas:boolean):string {
 return `Sí: el editor está disponible desde Chat. ${nativas?'Esta base declara herramientas nativas: podés pedirme que elija y ejecute la adecuada.':'Esta base no declara llamadas nativas; puedo entregar archivos al editor por bloques, y el servidor admite órdenes PC simples reconocidas.'}\nSandbox: ${raiz?'raíz confirmada '+raiz+'; su arranque y publicación deben verificarse.':'sin proyecto confirmado; una creación nueva se prepara en .creador/<nombre>.'}\nPC ${pc?'ON: acceso externo autorizado por tu sesión; la conexión se comprueba al ejecutar.':'OFF: acciones externas bloqueadas; editor interno disponible.'}`;
}
