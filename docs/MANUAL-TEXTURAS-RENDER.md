# Texturas y render — PC 1.0.50

En **Archivos → Explorador → Texturas** abre el módulo, describe la superficie y genera. Se usa Pollinations anónimo por defecto; no se leen claves ni se pasa a Gemini o a la API con saldo. Si falla, se informa el motivo. No implica gratuidad ilimitada ni disponibilidad garantizada.

El agente dispone de `generar_textura` con descripción, nombre, dimensiones y semilla; usa la misma ruta y política que el panel.

La herramienta HTTP es `POST /api/engine/texturas` con `{ "prompt": "asfalto gris", "nombre": "asfalto", "ancho": 512, "alto": 512, "seed": 7 }`. Consulta el manual con `GET /api/engine/texturas/manual`. Requiere autorización de escritura del sandbox. La ruta es relativa a la obra actual, el formato se corrige según bytes y no sobrescribe un nombre existente. Si cambias de proyecto durante la espera se descarta el guardado.

Los binarios permanecen en disco: no se convierten en texto ni se mandan automáticamente al contexto del modelo. Usa la ruta REAL devuelta, no supongas PNG. Una semilla no garantiza reproducción futura si cambia el servicio/modelo. El endpoint general de imágenes es independiente y conserva su cadena histórica; este módulo nunca usa su respaldo pago.

## Preparación profesional

1. Define escala real, UV y densidad de texel antes de generar; para este equipo empieza con 512 px y prueba una sola textura.

2. Describe superficie, color y desgaste; pide vista ortogonal, luz uniforme, sin sombras, texto ni perspectiva. El prompt solicita repetición, no la garantiza.

3. Guarda albedo/base color en public/textures. Revisa mosaico 3×3: elimina costuras y variaciones de iluminación antes de usarlo.

4. El albedo usa sRGB; roughness, metalness, normal, AO y height son datos lineales. No copies el albedo a todos los mapas ni inventes un normal certificado.

5. En Three.js carga la ruta real devuelta; configura SRGBColorSpace, RepeatWrapping y repeat según escala. Mantén color base neutro al aplicar el mapa.

6. En Blender usa UV, Principled BSDF y Color para albedo; Non-Color para datos y nodo Normal Map para normales. Confirma convención OpenGL/DirectX.

7. Comprueba bajo luz neutra y rasante. Añade iluminación, cámara y geometría: el generador produce una imagen, no renderiza tu escena.

8. En hardware antiguo reduce resolución, sombras y luces; mide FPS y memoria. No presupongas WebGL2 ni un render GPU moderno.

9. Conserva semilla, prompt, proveedor y modelo real. Verifica términos/licencia actuales y permiso comercial; sin garantía por ser anónimo. No envíes secretos al proveedor.

## Three.js (en el proyecto, con Three.js ya instalado)

```ts
const albedo = new THREE.TextureLoader().load('/textures/asfalto.jpg'); // sustituye por la ruta real
albedo.colorSpace = THREE.SRGBColorSpace;
albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
albedo.repeat.set(8, 8); // depende de UV y escala
const material = new THREE.MeshStandardMaterial({ map: albedo, roughness: 0.85, metalness: 0 });
```

No es una integración automática: aplica el material a tu malla y verifica que el servidor de tu proyecto sirve `public`. Un generador de imagen no demuestra ausencia de costuras, licencia comercial, mapas PBR correctos ni rendimiento.
