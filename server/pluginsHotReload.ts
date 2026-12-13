import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { EXTENSION_PERMISSIONS, type ExtensionManifest } from "../src/engine/extensions";

/** No ejecuta código: huella de recursos, permiso persistido y revisión estable. */
export class PluginHotReload {
  private grants: Record<string, string[]> = {};
  private known = new Set<string>();
  private stateFile: string;
  constructor(private root: string) {
    this.stateFile = path.join(root, ".plugin-grants.json");
    if (fs.existsSync(this.stateFile)) {
      try { const v = JSON.parse(fs.readFileSync(this.stateFile,"utf8"));
        if (v?.schema !== 1 || !v.grants || !Array.isArray(v.known)) throw Error("estado inválido");
        this.grants = v.grants; this.known = new Set(v.known);
      } catch { /* Estado corrupto: ninguna concesión implícita. */ }
    }
  }
  requested(m: ExtensionManifest): string[] {
    return [...new Set((m.permissions || []).filter(p => EXTENSION_PERMISSIONS.includes(p)))].sort();
  }
  pending(m: ExtensionManifest): string[] {
    return this.requested(m).filter(p => !(this.grants[m.id] || []).includes(p));
  }
  approved(m: ExtensionManifest): boolean { return this.known.has(m.id) && this.pending(m).length === 0; }
  approve(m: ExtensionManifest): void {
    this.grants[m.id] = this.requested(m); this.known.add(m.id); this.save();
  }
  forget(id: string): void { delete this.grants[id]; this.known.delete(id); this.save(); }
  private save(): void {
    fs.mkdirSync(this.root, {recursive:true});
    const tmp = this.stateFile + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify({schema:1,grants:this.grants,known:[...this.known]},null,2));
    fs.renameSync(tmp,this.stateFile);
  }
  fingerprint(dir: string): string {
    const h = createHash("sha256"); let count=0, bytes=0;
    const base=path.resolve(this.root, dir);
    const inside=path.relative(this.root,base);
    if (inside.startsWith("..") || path.isAbsolute(inside)) throw Error("Carpeta fuera de extensions");
    const walk=(d:string) => {
      for (const e of fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))) {
        if (["node_modules",".git"].includes(e.name)) continue;
        const p=path.join(d,e.name);
        if (e.isSymbolicLink() || fs.lstatSync(p).isSymbolicLink()) throw Error("Enlaces simbólicos no admitidos en plugins");
        if (e.isDirectory()) walk(p);
        else if (e.isFile()) {
          const s=fs.statSync(p); bytes+=s.size;
          if (++count>500 || bytes>16*1024*1024) throw Error("Plugin supera 500 recursos o 16 MiB");
          h.update(path.relative(base,p).replace(/\\/g,"/"));h.update("\0");h.update(fs.readFileSync(p));h.update("\0");
        }
      }
    };
    walk(base); return h.digest("hex");
  }
}
