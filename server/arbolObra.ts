import fs from 'node:fs';
import path from 'node:path';
import { esMateriaDelMotor } from '../src/engine/materiaEditor';

/** Lista lo que la misma autoridad de lectura/escritura considera la obra.
 * No recorre enlaces: un enlace no puede importar otra carpeta al proyecto. */
export function listarArbolObra(resolver: (rel: string) => string): { root: string; files: string[]; completo: boolean; fileSizes: Record<string, number> } {
  const root = resolver('.');
  const files: string[] = [];
  let completo = true;
  const fileSizes: Record<string, number> = {};
  const omitidas = new Set(['node_modules', '.git']);
  const recorrer = (dir: string, base: string) => {
    let entradas: fs.Dirent[];
    try { entradas = fs.readdirSync(dir, { withFileTypes: true }); } catch { completo = false; return; }
    for (const entrada of entradas) {
      if (entrada.isSymbolicLink()) continue;
      const rel = base ? `${base}/${entrada.name}` : entrada.name;
      if (entrada.isDirectory()) {
        if (!omitidas.has(entrada.name) && !esMateriaDelMotor(rel)) recorrer(path.join(dir, entrada.name), rel);
      } else if (entrada.isFile() && !esMateriaDelMotor(rel)) { files.push(rel); try { fileSizes[rel] = fs.statSync(path.join(dir,entrada.name)).size; } catch { completo=false; } }
    }
  };
  recorrer(root, '');
  files.sort();
  return { root, files, completo, fileSizes };
}
