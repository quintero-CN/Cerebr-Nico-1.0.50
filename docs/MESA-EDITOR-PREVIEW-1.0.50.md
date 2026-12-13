# Mesa → editor → disco → preview (1.0.50)

Evidencia: las capturas muestran cuatro bloques en Mesa, cero archivos en editor y
sandbox vacío. Mesa indexa texto del chat, no es prueba de escritura. La sesión JSON
subida antes contiene los cuatro bloques completos y archivos mezclados con datos
internos; no se puede deducir el estado del disco actual a partir de ese export viejo.

Correcciones aplicadas:
- Acción explícita Llevar archivos de este mensaje al editor. Aplica solo bloques con
  ruta explícita y cierre válido del mensaje seleccionado; no todo el historial.
- Si pisa contenido distinto, solicita confirmación. Conserva los archivos en editor
  incluso si falla el disco, informando el fallo sin declarar listo el sandbox.
- La generación nueva publica la instantánea al editor y al sync antes de escribir.
  Se retiraron timers y efectos del actualizador React para evitar duplicaciones.
- No se declara publicado un lote parcial. Se exige written + unchanged == candidatos.
- El sondeo periódico del disco no repuebla un editor vacío con proyectos antiguos.
- El pull filtra datos internos con la misma aduana del empaquetado.
- Editor vacío: aviso único y espera de archivos; no reintentos de arranque por vacío.

Pruebas realizadas: navegador con el mensaje REAL de la sesión aportada. Cuatro bloques
visibles en Mesa, editor vacío al arranque, aplicación explícita de los cuatro archivos,
un lote de sync, contenido del editor igual al lote. APIs de disco/sandbox simuladas;
no se afirma prueba real en Windows ni juego ejecutado en la máquina del usuario.
Las pruebas de preview de cambios1050 usan servidores HTTP reales para identidad,
rechazo de index viejo y CSS faltante. El ritual completo anterior era previo a estas
correcciones; debe repetirse. Sin entrega todavía por instrucción del usuario.
