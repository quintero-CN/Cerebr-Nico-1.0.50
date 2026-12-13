# Editor vacío y carpeta de trabajo — 1.0.50

Al abrir, el editor queda vacío incluso si se eligió restaurar el chat. Los archivos
anteriores se aparcan sin borrarlos y se recuperan explícitamente desde el menú CN.
Se cubren localStorage, IndexedDB y la hidratación del servidor. La carpeta vinculada
se elige manualmente desde el botón visible Carpeta de trabajo en el chat.

Causa encontrada: la preferencia antigua restaurar devolvía chat y archivos juntos;
IndexedDB y persistencia del servidor también podían reponer el árbol automáticamente.
El botón de carpeta existía, pero estaba oculto en + y rotulado Canal directo.

El contrato antiguo de IndexedDB se reprodujo rojo (46 correctas, 1 fallida), antes de
actualizar su expectativa: ahora debe aparcar, no abrir, también restaurando el chat.
Sin entrega en esta tanda; validación completa y Windows pendientes hasta sus resultados.
