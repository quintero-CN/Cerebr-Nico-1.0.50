# CerebroNico 1.0.50 — BCD y discos externos (v1.0.51)

Esta entrega es el paquete completo, no un parche. Ya trae:

- `bcdedit`, `mountvol` y `fsutil` en la lista blanca del puente.
- Permiso para trabajar en **cualquier unidad que no sea el disco del sistema**: pendrives, discos USB, discos externos y volúmenes de recuperación como `F:`.
- Guardas para que abrir el BCD no sea abrir la puerta de cualquier cosa.

## 1. Arrancar con permisos de administrador

`bcdedit` y `mountvol /s` **no funcionan sin elevación**. Windows devuelve «Acceso denegado» aunque estén en la lista blanca.

- Si abrís el proyecto con `iniciar_todo_windows.bat`, usá **`INICIAR-BCD-ADMIN.cmd`** (pide elevación y después llama al arranque normal).
- Si abrís el `.exe`, cerrá CerebroNico y abrilo con clic derecho → **Ejecutar como administrador**.

El puente hereda el permiso del proceso que lo lanza. Si la IDE corre sin administrador, el puente también.

## 2. Qué se permite y qué no

| Herramienta | Permitido | Bloqueado |
|---|---|---|
| `bcdedit` | `/enum`, `/enum all`, `/v`, `/store ...` | `/delete`, `/set`, `/import`, `/copy`, `/create`, `/addfirst`, `/addlast`, `/default`, `/timeout`… sin respaldo |
| `mountvol` | listar, `mountvol S: /s`, `/l` | `/d`, `/p`, `/r`, `/c` (quitan puntos de montaje) |
| `fsutil` | `fsutil fsinfo ...` | `setzero`, `deletejournal`, `repair`, etc. |

**Regla del BCD:** una orden que escribe no pasa hasta que exista un `/export` exitoso en las últimas **6 horas**. El respaldo se registra solo cuando `bcdedit /export` termina bien.

## 3. Secuencia para quitar la entrada de Windows 7

Abrí CerebroNico **como administrador** y pedile al agente, o corré en una consola elevada:

```bat
mountvol S: /s
bcdedit /store S:\EFI\Microsoft\Boot\BCD /enum all
bcdedit /store S:\EFI\Microsoft\Boot\BCD /export C:\Cerebronico\bcd-respaldo-20261218
```

Revisá la salida del `/enum all`. La entrada de Windows 7 es un **cargador de Windows** (`Windows Boot Loader`) con `description` que diga Windows 7. **No borres `{bootmgr}` ni la entrada del Windows actual.**

Cuando identifiques el GUID correcto:

```bat
bcdedit /store S:\EFI\Microsoft\Boot\BCD /delete {GUID-DE-WINDOWS-7}
```

El `/export` tiene que ir a una carpeta autorizada. `C:\Cerebronico` lo está. Si el agente intenta exportar a `C:\` o a `C:\Windows`, el puente lo rechaza a propósito.

### Si el BCD no está en `S:`

En un equipo UEFI el almacén vivo está en la partición EFI, que no tiene letra hasta que la montás. `mountvol S: /s` se la da. En un equipo BIOS/MBR suele estar en `C:\Boot\BCD` o en la partición activa; `bcdedit /enum all` sin `/store` usa el almacén del sistema.

## 4. Discos extraíbles y externos

Se autoriza **la unidad entera** cuando no es el disco del sistema:

- `E:`, `F:`, `G:`… conectados ahora o después.
- Pendrives (tipo extraíble) siempre.
- Discos USB que Windows reporta como «fijos» también, porque la letra no es la del sistema.

Para trabajar en uno: en el chat, elegí **vincular carpeta** y seleccioná la raíz de la unidad o una carpeta dentro. También podés escribir la ruta directamente (`F:\Recovery`).

Siguen bloqueadas, a propósito:

- La raíz del disco del sistema (`C:\`).
- `C:\Windows`, `C:\Program Files`, `C:\ProgramData`.
- `~/.ssh` y las carpetas críticas de POSIX.
- Las unidades de red no se autorizan solas (podés declararlas en `raices_extra` si las necesitás).

Las carpetas `$RECYCLE.BIN` y `System Volume Information` se saltean al escanear: no aportan y suelen negar permisos.

## 5. Si sigue diciendo «no está en la lista blanca»

El puente lee **dos** archivos y ahora los fusiona:

1. `C:\Cerebronico\puente-permitidos.json` (raíz de datos).
2. `puente-permitidos.json` junto al puente (esta instalación).

Si la copia vieja de `C:\Cerebronico` no tiene `bcdedit`, la fusión lo reañade. Las claves nuevas (`bcd_escritura`, `unidades_completas`, `unidades_extraibles_auto`) se heredan de esta instalación si la copia vieja no las declara.

Para confirmar qué está viendo el puente:

```bat
curl http://127.0.0.1:5000/api/seguridad/estado
```

Ese endpoint devuelve el conteo de binarios y raíces. Si el puente viejo sigue vivo en el puerto 5000, cerrá CerebroNico, terminá el proceso `python.exe` del puente y volvé a abrir. El supervisor no levanta una segunda instancia si el puerto tiene dueño: un puente viejo sigue mandando aunque el archivo nuevo esté en disco.

## 6. Verificación incluida

```bat
python scripts\verificar-bcd-externos.py
```

o doble clic en `VERIFICAR-BCD.cmd`. Son 20 comprobaciones: lista blanca, guardas de `bcdedit`, `mountvol`, `fsutil` y la regla de unidades. No toca el BCD real.

## 7. Lo que NO hace

- No borra ni repara el arranque por su cuenta.
- No desactiva `acceso_absoluto` ni las guardas de rutas.
- No permite `diskpart`. Para dar letra a la EFI alcanza con `mountvol`.
- No incluye `powershell`, `wmic` ni `attrib`: no hacen falta para esto.

> Si el equipo no arranca después de tocar el BCD, el respaldo del `/export` se restaura con `bcdedit /import <archivo>` desde un medio de recuperación. Por eso el respaldo es obligatorio antes de cualquier escritura.

## 8. Cuando termines, volvé a cerrar la puerta

`bcd_escritura` queda en `true` para que puedas hacer el trabajo. Cuando la entrada de Windows 7 esté borrada y verificada, ponelo en `false` en `puente-permitidos.json` y reiniciá el puente: `bcdedit` seguirá pudiendo **leer** (`/enum`), pero no escribir. No hace falta desinstalar nada.
