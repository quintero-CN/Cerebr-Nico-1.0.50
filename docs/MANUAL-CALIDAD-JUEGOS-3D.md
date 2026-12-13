# Juegos 3D: personajes definidos y movimiento fluido

## No confundir base con acabado
Un prototipo hecho de cajas es blockout para probar reglas, no un juego de guerra terminado. Las texturas no convierten un palo con esfera en un personaje. Primero silueta y proporciones; luego rig y animaciones; después materiales, luz y detalle. Si el pedido es 3D, no usar los esqueletos R46 2D como sustituto ni el generador de ambientes como juego completo.

## Diseño y assets antes de escribir
Define vista (primera/tercera persona), escala en metros, estética coherente, objetivo, controles y rendimiento objetivo. Planifica un soldado con torso, pelvis, brazos/piernas proporcionados, uniforme, casco, botas y equipo reconocible a distancia. Escoge GLB/glTF con malla, UV, rig y clips con licencia comprobada. No inventes archivos ni enlaces. Si no hay asset autorizado, pide uno o construye una malla procedural articulada con volúmenes claros, declarada estilizada y pendiente de revisión; NO ocultes un placeholder como producto final.

## Carga y animaciones
Usa GLTFLoader de la MISMA versión del Three local, rutas de la obra y Promise/catch con pantalla de carga/error. Mide Box3, escala y orientación; una malla de 100 metros no se arregla con cámara. Conserva rig/UV. Usa AnimationMixer y mixer.update(dt) en segundos. Inspecciona nombres de clips, no supongas que existen Idle/Walk/Run. Mapea reposo, caminar, correr, apuntar, disparar, recibir daño y morir a clips disponibles; si faltan, dilo. Cambios con crossFadeTo 0.15–0.25 s como punto de partida, no resetear la animación cada frame. Ajusta velocidad de caminar al desplazamiento real para evitar patinaje. Clones de SkinnedMesh requieren clonación compatible (SkeletonUtils si está disponible), no clone ingenuo. Limpia mixer, mallas, materiales y recursos compartidos sin doble dispose.

## Movimiento y física separados
Lee control-pc R45 y aplica movimiento por segundo, no pixeles/frame. Usa movimiento-3d como base: normaliza diagonal sin destruir intensidad analógica; transforma al plano XZ de la cámara; acelera/frena con respuesta exponencial, gira por camino corto y suaviza cámara. No teletransportes la malla con input. La cápsula/caja del colisionador no es la geometría visible. Integra colisión/barrido de cápsula y suelo, pendientes, escalones, gravedad y salto en tu física real; el módulo no los implementa. Límite dt no sustituye paso fijo: física a 1/60 con acumulador, tope de subpasos e interpolación de render cuando corresponda. Al perder foco, pausa y limpia controles/movimiento; al volver, reinicia reloj sin salto. Cámara con prueba de obstáculos para no atravesar paredes.

## Integración mínima del módulo
En actualizar(dt): lee entrada; llama movimiento.paso(dt, entrada, posición, yawCamara, yawPersonaje); copia posición/yaw en el actor; usa rapidez real para selección de estado y tempo de clips; actualiza mixer; aplica cámara suave; dibuja una vez por RAF. Y negativo de control-pc es adelante, Three usa -Z como frente en esta base. Un asset +Z debe rotarse en un grupo visual, no cambiar a escondidas la convención de física. Colisionar(candidato, anterior) debe devolver posición segura. Sin ese callback, NO hay colisiones ni gravedad.

## Texturas y luz
Consulta manual-texturas y textura-three; genera albedo local con generar_textura, confirma ruta y usa sRGB, UV y escala. Una foto no es un atlas del personaje ni PBR completo. Luz neutra para revisar; luego ambientación coherente, sombras limitadas y contraste para ver enemigos. Reutiliza materiales y texturas. Empieza con 512 px y una sombra; baja pixelRatio y resolución si el hardware no da. No añadas efectos costosos para tapar una malla pobre. Three r169 requiere WebGL2: comprobar contexto e informar si falta.

## Pruebas que separan prototipo de entrega
- Quieto, caminar, diagonal, giro 180°, frenado y cambio rápido de dirección.
- Correr, disparar, colisión, daño y reinicio si el juego declara esas funciones.
- Pérdida de foco y pestaña: sin teclas pegadas ni salto al reanudar.
- Distancia recorrida durante 10 s a 30/60/120 FPS comparable, con tolerancia declarada.
- Dos vistas del personaje: cerca para deformaciones y lejos para silueta/legibilidad.
- Pie apoyado y animación sin patinaje evidente; cámara sin atravesar obstáculos.
- Assets fallidos: aviso, sin pantalla negra ni errores sin capturar.
- Medir FPS/frametime p50 y p95 durante recorrido real, contar mallas/texturas/draw calls y avisar de lo no medido. Objetivo configurable; no garantizar 60 FPS por tener RAF.
- Sin assets/animación o prueba visual: estado PROTOTIPO, con pendientes. No renombrar "terminado" para salir del paso.

## Cierre en el editor
Sincroniza archivos; compila si hay build y llama revisar_cambios. Si está rojo corrige antes de declarar terminado. Luego llama abrir_previsualizador en el MISMO turno activo: la interfaz usa preparación R44 para raíz/huella. Una orden enviada no demuestra que la vista se cargó ni que se ve bien. Lee errores, identidad y recursos; inspecciona imagen y movimiento si hay herramientas disponibles. Si no las hay, informa "preview solicitado; revisión visual pendiente". No mates puertos ni exijas Puente PC para rutas internas.