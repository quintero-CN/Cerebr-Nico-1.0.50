// ============================================================================
// sandboxAcl.test.ts — LO QUE SE PUEDE PROBAR SIN WINDOWS, Y LO QUE NO SE MIENTE
// ============================================================================
// Esta tanda implementa el broker (política + token restringido + Job Object +
// ACL acotada), pero el entorno del agente es Linux: NO se puede afirmar que
// confine. Por eso la valla prueba exactamente lo que sí es verificable acá:
//   · la política rechaza rutas, ejecutables y perfiles peligrosos (puro, real);
//   · la cita de argumentos de Windows es la correcta (bytes, no intención);
//   · en plataforma no-Windows el broker NO se declara disponible ni opina de red;
//   · el script nativo contiene las llamadas que dice usar y no tiene eval;
//   · la bandera está apagada por defecto y las rutas existen y están cableadas.
// Lo que NO se prueba acá: que Windows realmente confunda al hijo. Eso queda
// declarado como pendiente y exige `-Mode Probe` en la máquina de Mario.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { evaluarSolicitud, citarWindows, BrokerAcl, PERFILES } from "../server/sandboxAcl";

let correctas = 0; const fallos: string[] = [];
const c = (s: string, v: unknown) => { if (v) { correctas++; console.log("PASS " + s); } else { fallos.push(s); console.log("FALLO " + s); } };
const R = process.cwd();
const raices = [R];
const base: any = { executable: "node", argv: ["-v"], cwd: R, profile: "workspace-write", timeoutMs: 5000 };

// — Política: lo que NO puede pasar.
c("no-Windows se rechaza con motivo", !evaluarSolicitud(base, { raices, plataforma: "linux" }).ok);
c("perfil desconocido", !evaluarSolicitud({ ...base, profile: "root" as any }, { raices, plataforma: "win32" }).ok);
c("metacaracteres en el ejecutable", !evaluarSolicitud({ ...base, executable: "no&del" }, { raices, plataforma: "win32" }).ok);
c("ejecutable fuera de raíces", !evaluarSolicitud({ ...base, executable: "C:\\Windows\\System32\\cmd.exe" }, { raices: ["C:\\proyecto"], plataforma: "win32" }).ok);
c("cwd fuera del workspace", !evaluarSolicitud({ ...base, cwd: "C:\\Windows" }, { raices: ["C:\\proyecto"], plataforma: "win32" }).ok);
c("control chars en argumento", !evaluarSolicitud({ ...base, argv: ["a\nb"] }, { raices, plataforma: "win32" }).ok);
c("demasiados argumentos", !evaluarSolicitud({ ...base, argv: Array(65).fill("x") }, { raices, plataforma: "win32" }).ok);
c("perfil full exige confirmación", !evaluarSolicitud({ ...base, profile: "full" }, { raices, plataforma: "win32" }).ok);
c("línea gigante rechazada", !evaluarSolicitud({ ...base, argv: ["x".repeat(4097)] }, { raices, plataforma: "win32" }).ok);

// — Política: lo que SÍ puede pasar, en Windows.
let plan = evaluarSolicitud(base, { raices, plataforma: "win32" });
c("solicitud razonable permitida", plan.ok && plan.confinado === true);
c("timeout acotado a 1000..600000", (() => { const a = evaluarSolicitud({ ...base, timeoutMs: 10 }, { raices, plataforma: "win32" }); const b = evaluarSolicitud({ ...base, timeoutMs: 9e9 }, { raices, plataforma: "win32" }); return a.timeoutMs === 1000 && b.timeoutMs === 600000; })());
c("full con confirmación se marca sin confinar", (() => { const p = evaluarSolicitud({ ...base, profile: "full", confirmar: true } as any, { raices, plataforma: "win32" }); return p.ok && p.confinado === false; })());
c("tres perfiles documentados", Object.keys(PERFILES).length === 3 && !!PERFILES["read-only"].escritura);

// — Cita de Windows (la que realmente usa CommandLineToArgvW).
c("sin espacios queda igual", citarWindows("node") === "node");
c("con espacios se cita", citarWindows("a b") === '"a b"');
c("vacío es \"\"", citarWindows("") === '""');
c("comilla interna se escapa", citarWindows('a"b') === '"a\\"b"');
c("barra final sin espacios no necesita comillas", citarWindows("a\\") === "a\\");
c("barra final con espacios se duplica", citarWindows("a b\\") === '"a b\\\\"');
c("ruta con backslashes y espacios", citarWindows("C:\\mi carpeta\\x") === '"C:\\mi carpeta\\x"');

// — Broker en Linux: no disponible, sin inventar aislamiento.
const broker = new BrokerAcl(R, { plataforma: "linux" });
const est = broker.probar();
c("probe en Linux no se declara disponible", est.disponible === false && est.probado === true);
c("probe dice por qué", /plataforma no Windows/.test(String(est.motivo)));
c("isolation honesto en cero", !est.isolation.tokenRestricted && !est.isolation.jobAssigned && !est.isolation.aclVerified);
c("red nunca se anuncia restringida", est.isolation.networkRestricted === false);
const exe = broker.ejecutar(plan);
c("ejecutar se niega sin confinamiento probado", exe.ok === false && /no está disponible/.test(String(exe.motivo)));
c("estado inicial tampoco miente", new BrokerAcl(R).estado().disponible === false);

// — Contrato del script nativo (lo que se puede auditar sin Windows).
const ps1 = path.join(R, "scripts/sandbox-acl.ps1");
c("existe scripts/sandbox-acl.ps1", fs.existsSync(ps1));
const ps = fs.readFileSync(ps1, "utf8");
c("script en ASCII puro", [...fs.readFileSync(ps1)].every(b => b < 128));
c("script en CRLF", !/(?<!\r)\n/.test(ps));
c("usa CreateRestrictedToken", ps.includes("CreateRestrictedToken"));
c("usa el SID RESTRICTED S-1-5-12", ps.includes("S-1-5-12"));
c("mata el árbol al cerrar (KILL_ON_JOB_CLOSE)", ps.includes("JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE"));
c("arranca suspendido y asigna al job", ps.includes("CREATE_SUSPENDED") && ps.includes("AssignProcessToJobObject"));
c("retira su propia ACE al terminar", ps.includes("/remove:g") && ps.includes("/grant"));
c("no usa eval ni texto como código", !/Invoke-Expression|iex\s/i.test(ps) && !/\$CommandLine\s*\|\s*Invoke/i.test(ps));
c("la prueba escribe fuera y exige que falle", ps.includes("outsideBlocked") && ps.includes("acl-probe-outside.txt"));
c("nunca declara red restringida", !/networkRestricted\s*=\s*\$true/.test(ps) && ps.includes('networkRestricted = $false'));

// — Cableado y bandera.
const server = fs.readFileSync(path.join(R, "server.ts"), "utf8");
c("rutas del broker cableadas", server.includes("registerSandboxAcl(app") && server.includes("new BrokerAcl("));
c("tres rutas declaradas", ["/api/sandbox/acl/estado", "/api/sandbox/acl/probar", "/api/sandbox/acl/exec"].every(r => server.includes(r) || fs.readFileSync(path.join(R, "server/sandboxAcl.ts"), "utf8").includes(r)));
c("bandera apagada por defecto (solo CN_SANDBOX_ACL=1)", /process\.env\.CN_SANDBOX_ACL === "1"/.test(fs.readFileSync(path.join(R, "server/sandboxAcl.ts"), "utf8")));
const envExample = fs.existsSync(path.join(R, ".env.example")) ? fs.readFileSync(path.join(R, ".env.example"), "utf8") : "";
c(".env.example no enciende el sandbox", !/CN_SANDBOX_ACL\s*=\s*1/.test(envExample));

console.log(`SANDBOX ACL: ${correctas} correctas · ${fallos.length} fallos`);
if (fallos.length) process.exit(1);
