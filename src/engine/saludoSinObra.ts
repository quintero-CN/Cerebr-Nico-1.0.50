/** Excepción estrecha: no interpreta órdenes ni adjuntos como conversación inocua. */
export function esSaludoSinObra(texto: string, adjuntos: number): boolean {
  if (adjuntos !== 0) return false;
  return /^[¡¿]*(?:hola(?: mundo)?|buen(?:os días|as tardes|as noches)|buen dia|buen día|hello|hi)[\s!.¡¿?]*$/iu.test(texto.trim());
}
