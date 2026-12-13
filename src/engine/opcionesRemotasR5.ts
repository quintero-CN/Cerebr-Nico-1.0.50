/** CLOUD-R5: capacidad del proveedor, no del presupuesto/RAM del cliente.
 * No altera permisos, mensajes, tools, muestreo ni detección de repetición.
 * `localVerificado` sólo procede del middleware del servidor, nunca del body.
 */
export function esRemotoVerificadoR5(remotoPerfil:boolean, localVerificado:boolean|undefined):boolean {
  return localVerificado === undefined ? remotoPerfil : localVerificado === false;
}
export function opcionesRemotasR5<T extends Record<string,unknown>>(opciones:T, remoto:boolean):T {
  const copia={...opciones};
  if(remoto){delete copia.num_ctx;delete copia.num_predict;}
  return copia;
}
