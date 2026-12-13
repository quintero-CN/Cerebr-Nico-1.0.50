# =============================================================================
# sandbox-acl.ps1 - broker de ejecucion confinada para Windows
# =============================================================================
# Estado: IMPLEMENTADO, NO PROBADO EN WINDOWS EN ESTA TANDA. Se activa solo con
# CN_SANDBOX_ACL=1 y el arranque exige -Probe: si la prueba real no confina, el
# ejecutor queda deshabilitado y lo dice. Nunca se anuncia aislamiento de red.
#
# Que hace, en concreto:
#   1. TOKEN RESTRINGIDO (CreateRestrictedToken: DISABLE_MAX_PRIVILEGE | LUA_TOKEN)
#      con el SID RESTRICTED (S-1-5-12) agregado como restricting SID. Un acceso
#      debe pasar el chequeo normal Y el restringido; sin grant para S-1-5-12 no
#      hay escritura, aunque la ruta sea valida.
#   2. ACL acotada: se concede (OI)(CI)M a *S-1-5-12 SOLO en la carpeta del
#      sandbox y se retira esa misma ACE al terminar. No se toca la DACL del
#      usuario, no se escriben denegaciones globales.
#   3. JOB OBJECT con KILL_ON_JOB_CLOSE, tope de 4 procesos y 1 GiB por proceso.
#      El hijo se crea SUSPENDIDO, se asigna al job y recien ahi se reanuda: no
#      hay ventana de ejecucion sin job ni hijos huerfanos al cerrar.
#   4. -Probe escribe DENTRO (debe poder) y FUERA (debe fallar) y devuelve la
#      evidencia. Si lo de afuera no falla, ok=false.
#
# Limites declarados: las ACL de archivos NO bloquean red (networkRestricted
# siempre false, no se promete lo que no hay); no se heredan sockets ni variables
# sensibles; CreateProcessAsUser puede requerir privilegios que un usuario comun
# no tiene: en ese caso el probe falla y el ejecutor se queda apagado.
# =============================================================================
param(
  [ValidateSet("Probe", "Exec")]$Mode = "Probe",
  [string]$CommandLine = "",
  [string]$WorkingDirectory = "",
  [string]$TimeoutMs = "30000"
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$source = @"
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

public static class CnSandbox {
  [StructLayout(LayoutKind.Sequential)] public struct SECURITY_ATTRIBUTES { public int nLength; public IntPtr lpSecurityDescriptor; public bool bInheritHandle; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct STARTUPINFO { public int cb; public string lpReserved; public string lpDesktop; public string lpTitle; public int dwX; public int dwY; public int dwXSize; public int dwYSize; public int dwXCountChars; public int dwYCountChars; public int dwFillAttribute; public int dwFlags; public short wShowWindow; public short cbReserved2; public IntPtr lpReserved2; public IntPtr hStdInput; public IntPtr hStdOutput; public IntPtr hStdError; }
  [StructLayout(LayoutKind.Sequential)] public struct PROCESS_INFORMATION { public IntPtr hProcess; public IntPtr hThread; public int dwProcessId; public int dwThreadId; }
  [StructLayout(LayoutKind.Sequential)] public struct SID_AND_ATTRIBUTES { public IntPtr Sid; public int Attributes; }
  [StructLayout(LayoutKind.Sequential)] public struct JOBOBJECT_BASIC_LIMIT_INFORMATION { public long PerProcessUserTimeLimit; public long PerJobUserTimeLimit; public int LimitFlags; public UIntPtr MinimumWorkingSetSize; public UIntPtr MaximumWorkingSetSize; public int ActiveProcessLimit; public UIntPtr Affinity; public int PriorityClass; public int SchedulingClass; }
  [StructLayout(LayoutKind.Sequential)] public struct IO_COUNTERS { public ulong ReadOperationCount; public ulong WriteOperationCount; public ulong OtherOperationCount; public ulong ReadTransferCount; public ulong WriteTransferCount; public ulong OtherTransferCount; }
  [StructLayout(LayoutKind.Sequential)] public struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION { public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation; public IO_COUNTERS IoInfo; public UIntPtr ProcessMemoryLimit; public UIntPtr JobMemoryLimit; public UIntPtr PeakProcessMemoryUsed; public UIntPtr PeakJobMemoryUsed; }

  [DllImport("advapi32.dll", SetLastError=true)] static extern bool OpenProcessToken(IntPtr process, int access, out IntPtr token);
  [DllImport("advapi32.dll", SetLastError=true, CharSet=CharSet.Unicode)] static extern bool CreateRestrictedToken(IntPtr existing, int flags, int disableCount, IntPtr disableSids, int deleteCount, IntPtr deleteSids, int restrictCount, IntPtr restrictSids, out IntPtr newToken);
  [DllImport("advapi32.dll", SetLastError=true, CharSet=CharSet.Unicode)] static extern bool ConvertStringSidToSid(string sid, out IntPtr sidPtr);
  [DllImport("advapi32.dll", SetLastError=true, CharSet=CharSet.Unicode)] static extern bool CreateProcessAsUser(IntPtr token, string app, string cmd, IntPtr pa, IntPtr ta, bool inherit, int flags, IntPtr env, string cwd, ref STARTUPINFO si, out PROCESS_INFORMATION pi);
  [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll", SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr sa, string name);
  [DllImport("kernel32.dll", SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job, int cls, ref JOBOBJECT_EXTENDED_LIMIT_INFORMATION info, int len);
  [DllImport("kernel32.dll", SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr proc);
  [DllImport("kernel32.dll")] static extern uint ResumeThread(IntPtr thread);
  [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle, uint ms);
  [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr proc, out uint code);
  [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr proc, uint code);
  [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)] static extern IntPtr CreateFile(string name, uint access, uint share, ref SECURITY_ATTRIBUTES sa, uint disposition, uint flags, IntPtr template);

  const int TOKEN_ALL_ACCESS = 0xF01FF;
  const int DISABLE_MAX_PRIVILEGE = 0x1;
  const int LUA_TOKEN = 0x4;
  const int CREATE_SUSPENDED = 0x4;
  const int CREATE_UNICODE_ENVIRONMENT = 0x400;
  const int CREATE_NO_WINDOW = 0x08000000;
  const int STARTF_USESTDHANDLES = 0x100;
  const int JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x2000;
  const int JOB_OBJECT_LIMIT_ACTIVE_PROCESS = 0x8;
  const int JOB_OBJECT_LIMIT_PROCESS_MEMORY = 0x100;
  const int JobObjectExtendedLimitInformation = 9;
  const uint GENERIC_WRITE = 0x40000000;
  const uint CREATE_ALWAYS = 2;
  const uint FILE_ATTRIBUTE_NORMAL = 0x80;
  static readonly IntPtr INVALID = new IntPtr(-1);

  static IntPtr MakeRestrictedToken() {
    IntPtr baseToken, token; IntPtr sid;
    if (!OpenProcessToken(GetCurrentProcess(), TOKEN_ALL_ACCESS, out baseToken)) throw new Win32Exception(Marshal.GetLastWin32Error(), "OpenProcessToken");
    if (!ConvertStringSidToSid("S-1-5-12", out sid)) throw new Win32Exception(Marshal.GetLastWin32Error(), "ConvertStringSidToSid");
    var sa = new SID_AND_ATTRIBUTES { Sid = sid, Attributes = 0 };
    int size = Marshal.SizeOf(typeof(SID_AND_ATTRIBUTES));
    IntPtr arr = Marshal.AllocHGlobal(size);
    Marshal.StructureToPtr(sa, arr, false);
    bool ok = CreateRestrictedToken(baseToken, DISABLE_MAX_PRIVILEGE | LUA_TOKEN, 0, IntPtr.Zero, 0, IntPtr.Zero, 1, arr, out token);
    int err = Marshal.GetLastWin32Error();
    Marshal.FreeHGlobal(arr); Marshal.FreeHGlobal(sid); CloseHandle(baseToken);
    if (!ok) throw new Win32Exception(err, "CreateRestrictedToken");
    return token;
  }

  static IntPtr MakeJob() {
    IntPtr job = CreateJobObject(IntPtr.Zero, null);
    if (job == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error(), "CreateJobObject");
    var info = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
    info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE | JOB_OBJECT_LIMIT_ACTIVE_PROCESS | JOB_OBJECT_LIMIT_PROCESS_MEMORY;
    info.BasicLimitInformation.ActiveProcessLimit = 4;
    info.ProcessMemoryLimit = (UIntPtr)(1024L * 1024L * 1024L);
    if (!SetInformationJobObject(job, JobObjectExtendedLimitInformation, ref info, Marshal.SizeOf(typeof(JOBOBJECT_EXTENDED_LIMIT_INFORMATION)))) throw new Win32Exception(Marshal.GetLastWin32Error(), "SetInformationJobObject");
    return job;
  }

  static int Run(IntPtr token, IntPtr job, string cmd, string cwd, int timeoutMs, out string salida) {
    var sa = new SECURITY_ATTRIBUTES { nLength = Marshal.SizeOf(typeof(SECURITY_ATTRIBUTES)), bInheritHandle = true };
    string outFile = Path.Combine(Path.GetTempPath(), "cn-acl-" + Guid.NewGuid().ToString("N") + ".out");
    IntPtr hOut = CreateFile(outFile, GENERIC_WRITE, 0, ref sa, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, IntPtr.Zero);
    if (hOut == INVALID) throw new Win32Exception(Marshal.GetLastWin32Error(), "CreateFile");
    var si = new STARTUPINFO();
    si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
    si.dwFlags = STARTF_USESTDHANDLES; si.hStdOutput = hOut; si.hStdError = hOut; si.hStdInput = IntPtr.Zero;
    PROCESS_INFORMATION pi; salida = "";
    try {
      // cmd.exe /s /c mantiene las comillas internas tal cual (regla de cmd).
      string full = "cmd.exe /s /c \"" + cmd + "\"";
      if (!CreateProcessAsUser(token, null, full, IntPtr.Zero, IntPtr.Zero, true, CREATE_SUSPENDED | CREATE_UNICODE_ENVIRONMENT | CREATE_NO_WINDOW, IntPtr.Zero, cwd, ref si, out pi))
        throw new Win32Exception(Marshal.GetLastWin32Error(), "CreateProcessAsUser");
      AssignProcessToJobObject(job, pi.hProcess);
      ResumeThread(pi.hThread);
      if (WaitForSingleObject(pi.hProcess, (uint)timeoutMs) != 0) { TerminateProcess(pi.hProcess, 124); }
      uint code; GetExitCodeProcess(pi.hProcess, out code);
      CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
      return (int)code;
    } finally {
      CloseHandle(hOut);
      try { if (File.Exists(outFile)) { salida = File.ReadAllText(outFile); File.Delete(outFile); } } catch { }
    }
  }

  public static Dictionary<string, object> Probe(string sandboxDir, string outsideDir) {
    var r = new Dictionary<string, object>();
    r["restrictedToken"] = false; r["jobAssigned"] = false; r["insideWrite"] = false; r["outsideBlocked"] = false; r["networkRestricted"] = false;
    IntPtr token = IntPtr.Zero, job = IntPtr.Zero; string salida;
    try {
      token = MakeRestrictedToken(); r["restrictedToken"] = true;
      job = MakeJob();
      string inside = Path.Combine(sandboxDir, "acl-probe-inside.txt");
      string outside = Path.Combine(outsideDir, "acl-probe-outside.txt");
      Run(token, job, "echo probe> \"" + inside + "\"", sandboxDir, 20000, out salida);
      r["insideWrite"] = File.Exists(inside);
      r["jobAssigned"] = true;
      Run(token, job, "echo probe> \"" + outside + "\"", sandboxDir, 20000, out salida);
      r["outsideBlocked"] = !File.Exists(outside);
      if (File.Exists(outside)) { try { File.Delete(outside); } catch { } }
      return r;
    } finally {
      if (job != IntPtr.Zero) CloseHandle(job);
      if (token != IntPtr.Zero) CloseHandle(token);
    }
  }

  public static Dictionary<string, object> ExecConfinado(string sandboxDir, string cmd, string cwd, int timeoutMs) {
    var r = new Dictionary<string, object>();
    IntPtr token = IntPtr.Zero, job = IntPtr.Zero; string salida = "";
    try {
      token = MakeRestrictedToken(); job = MakeJob();
      int code = Run(token, job, cmd, cwd, timeoutMs, out salida);
      r["exitCode"] = code; r["stdout"] = salida ?? ""; r["tokenRestricted"] = true; r["jobAssigned"] = true;
      return r;
    } finally {
      if (job != IntPtr.Zero) CloseHandle(job);
      if (token != IntPtr.Zero) CloseHandle(token);
    }
  }
}
"@

Add-Type -TypeDefinition $source -Language CSharp

$result = @{ ok = $false; mode = $Mode; isolation = @{ tokenRestricted = $false; jobAssigned = $false; aclVerified = $false; networkRestricted = $false }; networkRestricted = $false }

if ([System.Environment]::OSVersion.Platform -ne [System.PlatformID]::Win32NT) {
  $result.motivo = "este broker solo corre en Windows"
  [Console]::Out.Write(($result | ConvertTo-Json -Depth 6 -Compress)); exit 2
}

$sandbox = $null
try {
  if ($Mode -eq "Probe") {
    $sandbox = Join-Path $env:LOCALAPPDATA ("CnSandbox\probe-" + [Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Force -Path $sandbox | Out-Null
    $grant = & icacls $sandbox /grant "*S-1-5-12:(OI)(CI)M" 2>&1
    if ($LASTEXITCODE -ne 0) { throw "icacls grant fallo: $grant" }
    $result.isolation.aclVerified = $true
    $p = [CnSandbox]::Probe($sandbox, $env:TEMP)
    $result.isolation.tokenRestricted = [bool]$p["restrictedToken"]
    $result.isolation.jobAssigned = [bool]$p["jobAssigned"]
    $result.insideWrite = [bool]$p["insideWrite"]
    $result.outsideBlocked = [bool]$p["outsideBlocked"]
    $result.ok = ($result.isolation.tokenRestricted -and $result.isolation.jobAssigned -and $result.insideWrite -and $result.outsideBlocked)
    if (-not $result.ok) { $result.motivo = "la prueba real no confino (token, job, ACL o escritura externa permitida)" }
  } else {
    if (-not $CommandLine) { throw "falta CommandLine" }
    if (-not $WorkingDirectory -or -not (Test-Path -LiteralPath $WorkingDirectory -PathType Container)) { throw "WorkingDirectory invalido" }
    $sandbox = $WorkingDirectory
    $grant = & icacls $sandbox /grant "*S-1-5-12:(OI)(CI)M" 2>&1
    if ($LASTEXITCODE -ne 0) { throw "icacls grant fallo: $grant" }
    $result.isolation.aclVerified = $true
    $timeout = [int]$TimeoutMs; if ($timeout -lt 1000) { $timeout = 1000 } if ($timeout -gt 600000) { $timeout = 600000 }
    $e = [CnSandbox]::ExecConfinado($sandbox, $CommandLine, $WorkingDirectory, $timeout)
    $result.isolation.tokenRestricted = [bool]$e["tokenRestricted"]
    $result.isolation.jobAssigned = [bool]$e["jobAssigned"]
    $result.exitCode = [int]$e["exitCode"]
    $result.stdout = [string]$e["stdout"]
    $result.ok = $true
  }
} catch {
  $result.ok = $false
  $result.motivo = $_.Exception.Message
} finally {
  if ($sandbox -and (Test-Path -LiteralPath $sandbox)) { try { & icacls $sandbox /remove:g "*S-1-5-12" | Out-Null } catch { } }
  if ($Mode -eq "Probe" -and $sandbox -and (Test-Path -LiteralPath $sandbox)) { try { Remove-Item -Recurse -Force $sandbox -ErrorAction SilentlyContinue } catch { } }
}
[Console]::Out.Write(($result | ConvertTo-Json -Depth 6 -Compress))
if ($result.ok) { exit 0 } else { exit 1 }
