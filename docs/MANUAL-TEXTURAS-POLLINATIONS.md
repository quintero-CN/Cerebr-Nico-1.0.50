# Manual: texturas de Pollinations en el editor CerebroNico

## 0. Qué hace y qué no
- `generar_textura` pide UNA imagen de color base (albedo) al servicio anónimo y la guarda en `public/textures/` de la obra abierta con la extensión real detectada. Devuelve la ruta real, el modelo declarado, la semilla y las advertencias.
- No genera normal, roughness, metalness, AO ni height. No garantiza que la imagen sea repetible sin costuras. No renderiza tu escena. No sobrescribe: si el nombre existe responde 409.
- El servicio anónimo puede devolver 429/5xx o una página de espera con 200: el motor reintenta dos veces y luego informa el motivo. No lo interpretes como "ya está" sin mirar el JSON.

## 1. Orden correcto (no improvisar)
1. Define escala real y densidad de texel ANTES de generar: una pared de 3 m con textura de 512 px da aproximadamente 5,9 mm/px; un detalle fino necesita 1024 px.
2. Genera una sola textura de prueba con `generar_textura` (prompt, nombre, ancho, alto, seed).
3. Revisa el JSON: `ok`, `ruta`, `modeloUsado`, `advertencias`. Si `ok:false`, lee `fallos[].motivo` y NO escribas código que la dé por hecha.
4. Abre la imagen y comprueba: sin texto, sin sombras duras, sin perspectiva, color parejo. Revisa el mosaico 3×3 (copiar y repetir) y anota las costuras.
5. Recién entonces carga la textura en la escena y mírala bajo la luz real del juego.

## 2. Prompts que sirven
- Estructura: `<superficie>, <material>, <color>, <desgaste>, seamless tileable, orthographic top view, even neutral lighting, no shadows, no text, no perspective, base color only`.
- Ejemplos: `concrete wall, grey, fine aggregate, subtle stains`, `military fabric, olive drab, worn weave`, `steel plate, scratched paint, faded green`.
- Evita: "4k ultra realistic cinematic", marcas, personas, texto, iluminación dramática. El servicio gratuito no obedece detalles finos y las sombras arruinan el mosaico.
- Semilla: ayuda a repetir la petición, pero no garantiza consistencia ni bytes idénticos; el upstream puede cambiar de modelo. Guarda prompt, seed y modelo en un comentario del código.

## 3. Guardar y nombrar
- Nombre: `[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}`, sin ruta ni extensión. La ruta usa la extensión real detectada en la respuesta. No asumas que será .jpg: usa `ruta`.
- Un nombre por material y variante: `hormigon_base`, `hormigon_base_b`. No reutilices un nombre para otra cosa: no se sobrescribe y perderías el rastro.
- Descarga siempre a disco mediante la herramienta. NO pongas la URL de Pollinations en el `src` del juego: en el sandbox la CSP es `default-src 'self'`, el hotlink puede fallar por red o CORS, y cada visita pediría una imagen nueva (cuota y resultados distintos).

## 4. Cargar en Three.js (r150+)
```js
import * as THREE from 'three';
const cargador = new THREE.TextureLoader();
const mapa = await cargador.loadAsync('./public/textures/hormigon_base.jpg'); // ruta relativa a la obra
mapa.colorSpace = THREE.SRGBColorSpace;      // SOLO color base
mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping;
mapa.repeat.set(2, 2);                        // 1 repetición = 1 vez por UV
mapa.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
mapa.needsUpdate = true;
const mat = new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.85, metalness: 0.0, color: 0xffffff });
```
- Deja `color` en blanco al usar `map`: si lo tiñes, multiplicas y el resultado se oscurece.
- Normal/roughness/AO van con `colorSpace = THREE.NoColorSpace` (por defecto). Nunca marques un dato como sRGB.
- Si el archivo falta, la promesa se rechaza: usa `try/catch` y un color plano de respaldo. Un juego que no arranca por una textura es peor que uno sin textura.
- `wrapS/wrapT` solo repetirán bien si la imagen es tileable; si ves costura, baja `repeat` o corrige la imagen.

## 5. En el editor y el previsualizador
1. Escribe la obra (código, config y texturas) y pulsa Compilar si tu host lo pide.
2. Abre el previsualizador con `abrir_previsualizador`; arranca el sandbox :3500 y refresca.
3. Verifica la raíz real con `http://127.0.0.1:3500/__cn_info`: si sirve otra carpeta, la textura "no aparece" aunque exista.
4. Si tu obra tiene CSP `default-src self`, permite solo el propio origen: `public/textures/...` entra; una URL externa necesita permiso CSP y CORS, y no se recomienda.
5. Si la textura no se ve: revisa ruta y mayúsculas (la sensibilidad depende del sistema/host: usa el nombre exacto), el estado 404 en la pestaña Red, y que el material tenga `map` y `needsUpdate`.

## 6. Calidad y rendimiento en hardware antiguo
- Empieza en 512×512; sube a 1024 solo si el detalle se nota en pantalla. 2048 puede tardar y pesar sin ganar nada en un monitor de 1366×768.
- Reutiliza UNA textura por material en varias mallas (misma instancia). Cada `TextureLoader.load` descarga y sube a GPU otra vez si no compartes.
- Sombras: una sola luz con sombra y mapa 1024; mide FPS antes y después.
- La versión vendorizada r169 requiere WebGL2: comprueba el contexto antes de crear el renderer. Si falta, informa incompatibilidad; no prometas una degradación automática a WebGL1.

## 7. Errores típicos y qué significan
| Síntoma | Causa real | Qué hacer |
|---|---|---|
| Textura lavada o muy clara | faltó `colorSpace = sRGB` | aplicarlo solo al albedo |
| Se ve roja/azul | normal mal marcada como sRGB | `NoColorSpace` |
| Rejilla visible | repeat alto con imagen no tileable | bajar repeat o corregir imagen |
| 404 en la obra | ruta con mayúsculas o fuera de `public/` | usar la ruta devuelta por la herramienta |
| 429 al generar | cuota anónima | esperar y reintentar; no paralelizar 10 texturas |
| Se ve en editor y no en preview | el :3500 sirve otra raíz | consultar `__cn_info` |
| PNG con transparencia negra | material sin `transparent` | decidir si hace falta alfa |

## 8. Cierre honesto
- Declara: cuántas texturas se generaron, con qué prompt/seed, qué modelo respondió, qué se miró en pantalla y qué quedó sin mosaico perfecto.
- Si solo generaste albedo, dilo: no es un material PBR. Si no mediste FPS, no inventes una cifra.
## 9. Integración de rutas según el host
`public/textures/x.jpg` es la ruta en disco. En Vite, `public/` se publica en la raíz y la URL usual es `/textures/x.jpg` (o `import.meta.env.BASE_URL + 'textures/x.jpg'` si hay subruta). En un servidor estático que sirve la obra sin transformar, puede ser `./public/textures/x.jpg`. El ejemplo anterior es para ese segundo caso. Prueba la URL con Red/HTTP 200 y decodificación real: un 200 con index.html no es una textura. No renombres ni muevas a ciegas.

## 10. UV, atlas y personajes
Una tela repetible sirve para una pared o uniforme con UV preparadas; no es una piel completa de personaje. Un GLB trae UV, materiales y esqueleto: conserva ese atlas o crea uno para ese UV. No pegues una foto de soldado a un cubo. Si sustituyes un mapa de un material glTF, comprueba orientación; en Three.js suele necesitar `flipY = false` para seguir la convención glTF. No repitas un atlas.

## 11. PBR y Blender
Albedo → Base Color en Principled BSDF con espacio Color/sRGB. Roughness, metallic, AO, height y normal son datos Non-Color; el normal pasa por nodo Normal Map. Verifica OpenGL/DirectX (canal verde) y origen de los mapas. No copies albedo a normal ni roughness para simular un material PBR; se permite derivación aproximada solo si se declara y revisa. Desplazamiento cambia geometría y cuesta más.

## 12. Servicio actual, privacidad y costes
El código de esta versión llama `https://image.pollinations.ai/prompt/...` sin clave. La documentación oficial actual presenta la API unificada `https://gen.pollinations.ai` con autenticación y presupuesto. NO son equivalentes: si el anónimo falla con 401/403/404, informa el error y permite material local; este parche no migra ni activa un proveedor de pago. No envíes secretos ni datos personales al prompt. Modelo solicitado no es modelo confirmado; lee `modeloUsado` y sus advertencias. Revisa términos/licencia del proveedor y assets antes de distribuir comercialmente. No se hizo una generación remota real al preparar este manual.

## 13. Ejemplo de petición y ejecución de principio a fin
1. Abre la carpeta de la obra en el editor (no la raíz de la IDE); consulta `contexto_rutas` o `list_files` si tienes dudas. No exige Puente PC para el carril interno.
2. Solicita `generar_textura` con `{"prompt":"concrete wall, grey, fine aggregate, subtle stains","nombre":"hormigon_base","ancho":512,"alto":512,"seed":42}`.
3. Espera el resultado y lee la ruta real. Revisa la imagen y el mosaico. Guarda procedencia en `assets.manifest.json`: prompt, seed, proveedor, modeloUsado, ruta, revisión y licencia si se conoce. No inventes una licencia.
4. Consulta `obtener_plantilla_motor` con `id: textura-three`; copia el módulo y conecta la URL correcta para tu host. Usa `try/catch` y un material plano de respaldo, con aviso visible. No ejecutes nuevas generaciones en cada frame.
5. Conecta el material a la geometría con UV. Comprueba iluminación, tamaño de repetición y memoria; libera la textura con `dispose()` al cerrar, una vez por instancia compartida.
6. Sincroniza los archivos; ejecuta el build declarado si existe y `revisar_cambios`. Si hay rojo, corrige antes de dar por terminado.
7. Llama `abrir_previsualizador` en el mismo turno activo. R44 prepara/verifica raíz y huella, pero eso no mide FPS ni errores de WebGL. Comprueba pantalla y movimientos; distingue orden enviada de vista realmente cargada.

## 14. Fuentes de consulta
- Pollinations: https://gen.pollinations.ai/docs (consultado 2026-12-09; no se verificó una generación remota).
- Gestión de color Three.js: https://discourse.threejs.org/t/updates-to-color-management-in-three-js-r152/50791
- GLTFLoader y AnimationMixer: documentación Three.js; usar API compatible con el motor vendorizado, sin mezclar versiones.
