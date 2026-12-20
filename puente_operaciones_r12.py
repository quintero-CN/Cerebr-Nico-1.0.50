"""Ampliación explícita de herramientas de lectura/diagnóstico y copia contenida; sin shell arbitrario."""
import hashlib
import os
import re
import shutil

BINARIOS_R12 = ['ruby','gem','bundle','dotnet','msbuild','nuget','php','composer','tsc','eslint','prettier','pytest','ruff','mypy','uv','uvx','rclone','jq','yq','rg','fd','bat','file','stat','sort','uniq','cut','tr','sed','awk','basename','dirname','realpath','readlink','hostname','more','fc','certutil']
# sed/awk/rclone NO se conceden automáticamente: sus formas ejecutables/mutantes requieren otra política.
BINARIOS_R12 = [b for b in BINARIOS_R12 if b not in ('sed','awk','rclone','certutil')]
NATIVOS_R12 = ['more','fc','vol']

def ampliar_config_r12(cfg):
    """No modifica raíces, acceso_absoluto ni el interruptor de ejecución."""
    resultado=dict(cfg)
    resultado['binarios_permitidos']=list(dict.fromkeys(list(cfg.get('binarios_permitidos',[]))+BINARIOS_R12))
    resultado['nativos_windows']=list(dict.fromkeys(list(cfg.get('nativos_windows',[]))+NATIVOS_R12))
    resultado['operaciones_archivo_r12']=True
    return resultado

def normalizar_binario_r12(nombre,windows):
    base=(nombre.replace('\\','/').rsplit('/',1)[-1] if windows else os.path.basename(nombre))
    if windows:
        base=base.lower()
        for extension in ('.exe','.cmd','.bat'):
            if base.endswith(extension):return base[:-len(extension)]
    return base

def codigo_directo_r12(command,partir,permitidos,windows):
    """Operadores dentro de UN argumento de código no son redirección; jamás vuelve al shell."""
    m=re.fullmatch(r'\s*(node|python|python3|py)(?:\.exe)?\s+(-e|-c)\s+"((?:[^"\r\n]|"")*)"\s*',command,re.I)
    if not m:return None
    base=normalizar_binario_r12(m.group(1),windows)
    if base not in permitidos:return None
    if (base=='node' and m.group(2)!='-e') or (base!='node' and m.group(2)!='-c'):return None
    try:
        args=partir(command)
        return [args] if len(args)==3 else None
    except ValueError:return None

def ejecutar_archivo_r12(command,cwd,resolver,activo,habilitado):
    """Reconoce únicamente copy/cp, mkdir/md y fs_copy; ambos extremos pasan por resolver."""
    if not re.match(r'(?i)^\s*(?:copy|cp|mkdir|md|fs_copy)\b',command):return None
    if not activo:return 403,{'ok':False,'error':'agente_pc_activo=false: operaciones deshabilitadas'}
    if not habilitado:return 403,{'ok':False,'error':'Operaciones de archivo R12 no habilitadas en la configuración activa'}
    # Gramática de rutas, no shell ni flags generales. Espacios requieren comillas dobles.
    token=r'(?:"[^"\r\n]*"|[^\s"\r\n]+)'
    m=re.fullmatch(r'\s*(copy|cp|fs_copy|mkdir|md)\s+('+token+r')(?:\s+('+token+r'))?\s*',command,re.I)
    if not m:return 400,{'ok':False,'error':'Usá copy "origen" "destino" o mkdir "carpeta", sin opciones ni encadenar comandos'}
    op=m.group(1).lower();rutas=[x[1:-1] if x.startswith('"') else x for x in m.groups()[1:] if x is not None]
    if any(not x or x.startswith('-') or re.search(r'[&|<>^%;`\r\n*?]',x) or '$' in x for x in rutas):return 403,{'ok':False,'error':'Rutas de operación directa no admiten shell, variables, glob ni opciones'}
    if op in ('mkdir','md') and len(rutas)!=1:return 400,{'ok':False,'error':'mkdir acepta una sola carpeta'}
    if op not in ('mkdir','md') and len(rutas)!=2:return 400,{'ok':False,'error':'copy necesita origen y destino'}
    def ruta(x):return resolver(x if os.path.isabs(x) or re.match(r'(?i)^(desktop|documents|downloads)/',x) else os.path.join(cwd,x))
    try:
        origen=ruta(rutas[0])
        if op in ('mkdir','md'):
            os.makedirs(origen,exist_ok=True);return 200,{'ok':True,'exitCode':0,'path':origen,'stdout':'Carpeta confirmada: '+origen,'stderr':''}
        destino=ruta(rutas[1])
        if os.path.isdir(destino):destino=resolver(os.path.join(destino,os.path.basename(origen)))
        if not os.path.isfile(origen):return 400,{'ok':False,'error':'El origen debe ser un archivo regular; no se copian carpetas recursivamente'}
        if os.path.realpath(origen)==os.path.realpath(destino):return 400,{'ok':False,'error':'Origen y destino coinciden'}
        if os.path.exists(destino):return 409,{'ok':False,'error':'El destino ya existe; no se sobrescribe automáticamente','path':destino}
        if not os.path.isdir(os.path.dirname(destino)):return 400,{'ok':False,'error':'La carpeta destino no existe; creala explícitamente con mkdir'}
        # Exclusive create prevents accidental replacement; stream in bounded chunks.
        with open(origen,'rb') as fuente,open(destino,'xb') as salida:shutil.copyfileobj(fuente,salida,1024*1024)
        def digest(p):
            h=hashlib.sha256()
            with open(p,'rb') as f:
                for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
            return h.hexdigest()
        a,b=digest(origen),digest(destino)
        if a!=b:return 422,{'ok':False,'error':'La copia no coincide con el origen','path':destino}
        return 200,{'ok':True,'exitCode':0,'source':origen,'path':destino,'bytes':os.path.getsize(destino),'sha256':b,'stdout':'Copia verificada por SHA-256: '+destino,'stderr':''}
    except PermissionError as e:return 403,{'ok':False,'error':str(e)}
    except (OSError,ValueError) as e:return 400,{'ok':False,'error':str(e)}
