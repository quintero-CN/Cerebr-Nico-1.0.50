# Sandbox ACL de Windows — estado real (PC 1.0.49)

Autor de CerebroNico: Mario Nicolas Quintero, Montevideo, Uruguay.

## Qué hay implementado

`server/sandboxAcl.ts` + `scripts/sandbox-acl.ps1` forman un broker opt-in:

- **Token restringido**: `CreateRestrictedToken(DISABLE_MAX_PRIVILEGE | LUA_TOKEN)` con el SID `S-1-5-12` como *restricting SID*. Un acceso debe pasar la comprobación normal y la restringida.
- **ACL acotada**: concede `(OI)(CI)M` a `*S-1-5-12` solo en la carpeta del sandbox y retira esa misma ACE al terminar. No reemplaza la DACL del usuario ni escribe denegaciones globales.
- **Job Object**: `KILL_ON_JOB_CLOSE`, tope de procesos y de memoria por proceso; el hijo nace suspendido, se asigna al job y recién entonces se reanuda.
- **Prueba real `-Mode Probe`**: escribe dentro (debe poder) y fuera (debe fallar). Solo si ambas se cumplen, el broker se declara `disponible`.
- **Rutas**: `GET /api/sandbox/acl/estado`, `POST /api/sandbox/acl/probar`, `POST /api/sandbox/acl/exec`, todas con la misma autorización del sandbox y **apagadas por defecto** (`CN_SANDBOX_ACL=1` para habilitar).

## Qué NO está probado

El entorno del agente es Linux: **ninguna prueba se ejecutó en Windows**. No se afirma que confine, ni que `CreateProcessAsUser` funcione con un usuario sin privilegios. Si el probe falla, el ejecutor queda apagado con el motivo; no hay repliegue silencioso a ejecución sin sandbox.

## Límites declarados

- Las ACL de archivos **no bloquean red**: `networkRestricted` es siempre `false` y no se anuncia aislamiento de red.
- El broker no está conectado todavía al ejecutor de herramientas del agente (`pc_exec`): las herramientas siguen pasando por las guardas de aplicación actuales. Conectarlo exige aprobar el probe en Windows primero.
- Requiere Windows con PowerShell 5+, y `CreateProcessAsUser` puede necesitar privilegios que un usuario común no tiene: en ese caso el probe falla y el ejecutor queda apagado.

## Prueba que debe correr Mario (Windows)

```powershell
$env:CN_SANDBOX_ACL="1"
# con la IDE arriba:
Invoke-RestMethod -Method Post http://127.0.0.1:3000/api/sandbox/acl/probar
```

Esperado: `ok:true` con `isolation.tokenRestricted/jobAssigned/aclVerified` en `true` y `outsideBlocked:true`. Si devuelve `ok:false`, el motivo dice exactamente qué falló y el ejecutor no se habilita.
