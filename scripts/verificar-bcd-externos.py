#!/usr/bin/env python3
"""Verificación de la lista blanca BCD + unidades externas (v1.0.51).

No levanta el puente ni toca el BCD real: importa el módulo, revisa la
configuración efectiva y prueba las guardas con comandos de mentira.

Uso:  python scripts/verificar-bcd-externos.py
Salida: PASS/FAIL por comprobación; código 1 si algo falla.
"""
import importlib.util
import json
import os
import sys
import tempfile
import time

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUENTE = os.path.join(RAIZ, "agent_bridge_5000.py")

fallos = []
oks = 0


def c(nombre, condicion, detalle=""):
    global oks
    if condicion:
        oks += 1
        print("PASS  " + nombre)
    else:
        fallos.append(nombre + ((" -> " + detalle) if detalle else ""))
        print("FAIL  " + nombre + ((" -> " + detalle) if detalle else ""))


with tempfile.TemporaryDirectory() as td:
    # Config vieja de la raíz de datos: sin bcdedit ni claves nuevas. El
    # cargador tiene que fusionarla con la del puente, no dejar que gane.
    with open(os.path.join(td, "puente-permitidos.json"), "w", encoding="utf-8") as f:
        json.dump({"binarios_permitidos": ["node", "python"],
                   "nativos_windows": ["dir"], "raices_extra": ["D:/datos"],
                   "acceso_absoluto": False, "agente_pc_activo": True}, f)
    os.environ["CN_PROJECT_DIR"] = td

    spec = importlib.util.spec_from_file_location("cn_bridge_verif", PUENTE)
    b = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(b)

    c("bcdedit entra en la lista blanca", "bcdedit" in b.BINARIOS_PERMITIDOS)
    c("mountvol entra en la lista blanca", "mountvol" in b.BINARIOS_PERMITIDOS)
    c("fsutil entra en la lista blanca", "fsutil" in b.BINARIOS_PERMITIDOS)
    c("bcd_escritura llega desde la config del puente", b.BCD_ESCRITURA is True)
    c("el respaldo del BCD es obligatorio", b.BCD_RESPALDO_OBLIGATORIO is True)
    c("unidades completas habilitadas", b.UNIDADES_COMPLETAS is True)
    c("unidades extraíbles automáticas", b.UNIDADES_EXTRAIBLES_AUTO is True)
    c("la config vieja de datos se fusionó", "D:/datos" in b.RAICES_EXTRA)

    def valida(cmd):
        tramos, motivo = b._validar_comando(cmd)
        return tramos is not None, motivo or ""

    ok, _ = valida("bcdedit /enum all")
    c("bcdedit /enum all se permite (lectura)", ok)
    ok, motivo = valida("bcdedit /delete {1111-2222}")
    c("bcdedit /delete se bloquea sin respaldo", (not ok) and "respaldo" in motivo.lower(), motivo)

    os.makedirs(os.path.dirname(b._BCD_MARCADOR), exist_ok=True)
    with open(b._BCD_MARCADOR, "w", encoding="utf-8") as f:
        json.dump({"epoch": time.time(), "comando": "bcdedit /export C:\\Cerebronico\\bcd-respaldo-verificacion"}, f)
    c("el marcador de respaldo se reconoce", b._respaldo_bcd_reciente() is True)
    ok, _ = valida("bcdedit /delete {1111-2222}")
    c("con respaldo reciente, /delete se permite", ok)
    os.remove(b._BCD_MARCADOR)

    ok, motivo = valida("mountvol S: /d")
    c("mountvol /d se bloquea", (not ok) and "bloqueado" in motivo.lower(), motivo)
    ok, _ = valida("mountvol S: /s")
    c("mountvol /s se permite", ok)

    ok, motivo = valida("fsutil setzero C:")
    c("fsutil setzero se bloquea", (not ok) and "fsinfo" in motivo.lower(), motivo)
    ok, _ = valida("fsutil fsinfo drives")
    c("fsutil fsinfo se permite", ok)

    c("unidad extraíble E: se autoriza", b._unidad_autorizada("E:\\", "C:\\", 2)[0] is True)
    c("el disco del sistema C: NO se autoriza entero", b._unidad_autorizada("C:\\", "C:\\", 3)[0] is False)
    c("un disco fijo secundario D: se autoriza", b._unidad_autorizada("D:\\", "C:\\", 3)[0] is True)
    c("una unidad de red Z: no se autoriza sola", b._unidad_autorizada("Z:\\", "C:\\", 4)[0] is False)

print()
print("RESULTADO: %d comprobaciones OK, %d fallo(s)" % (oks, len(fallos)))
for f in fallos:
    print("  - " + f)
sys.exit(1 if fallos else 0)
