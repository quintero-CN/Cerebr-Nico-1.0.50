/** Sólo nombres explícitos del usuario, nunca del código o de la respuesta del modelo. */
export function nombreProyectoSolicitado(texto:string):string|null {
  if(typeof texto!=='string'||texto.includes('\n')||/[?¿]/.test(texto)||/^\s*no\b/iu.test(texto))return null;
  const m=/\b(?:proyecto|carpeta|web|aplicaci[oó]n)\s+(?:nuev[oa]\s+)?(?:llamad[oa]|denominad[oa]|con\s+(?:el\s+)?nombre|que\s+se\s+llame)\s+(?:["«]([^"»]{1,80})["»]|([\p{L}\p{N}_-]{1,80}))/iu.exec(texto);
  const nombre=(m?.[1]||m?.[2]||'').trim();
  if(!nombre||/[\\/:*?"<>|\x00-\x1f]/.test(nombre)||/[. ]$/.test(nombre)||nombre==='.'||nombre==='..'||/^(?:con|com|aux|nul|prn|lpt)[0-9]?$/i.test(nombre))return null;
  return nombre;
}
