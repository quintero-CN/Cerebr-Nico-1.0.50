/** R48: tipos JSON Schema, no prosa en type; solo migra anotación heredada conocida. */
const TIPOS=new Set(['string','number','integer','boolean','object','array','null']);
function tipoValido(tipo:any,ruta:string){if(typeof tipo==='string'&&TIPOS.has(tipo))return;if(Array.isArray(tipo)&&tipo.length&&tipo.every(t=>typeof t==='string'&&TIPOS.has(t)))return;throw Error('Esquema de herramienta inválido en '+ruta+': tipo '+JSON.stringify(tipo));}
export function validarEsquemaHerramienta(s:any,ruta='$'):void{
 if(typeof s==='boolean')return;
 if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Esquema inválido en '+ruta);
 if(s.type!==undefined)tipoValido(s.type,ruta+'/type');
 if(s.properties!==undefined){if(!s.properties||typeof s.properties!=='object'||Array.isArray(s.properties))throw Error('properties inválido en '+ruta);for(const [k,v]of Object.entries(s.properties))validarEsquemaHerramienta(v,ruta+'/properties/'+k);}
 if(s.required!==undefined&&(!Array.isArray(s.required)||!s.required.every((n:any)=>typeof n==='string')))throw Error('required inválido en '+ruta);
 for(const k of ['anyOf','oneOf','allOf','prefixItems'])if(s[k]!==undefined){if(!Array.isArray(s[k]))throw Error(k+' inválido en '+ruta);s[k].forEach((v:any,i:number)=>validarEsquemaHerramienta(v,ruta+'/'+k+'/'+i));}
 for(const k of ['items','additionalProperties','not','if','then','else','contains','propertyNames'])if(s[k]!==undefined){if(k==='items'&&Array.isArray(s[k]))s[k].forEach((v:any,i:number)=>validarEsquemaHerramienta(v,ruta+'/'+k+'/'+i));else validarEsquemaHerramienta(s[k],ruta+'/'+k);}
 for(const k of ['$defs','definitions','patternProperties','dependentSchemas'])if(s[k]!==undefined)for(const [n,v]of Object.entries(s[k]))validarEsquemaHerramienta(v,ruta+'/'+k+'/'+n);
}
function migrar(s:any):any{
 if(typeof s==='boolean')return s;
 if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Esquema remoto inválido.');
 const out={...s};const opcionales=new Set<string>();
 if(out.properties){out.properties={};for(const [k,v]of Object.entries(s.properties)){const t:any=v;if(typeof t?.type==='string'&&/^(string|number|integer|boolean|object|array|null)\s+\(opcional\)$/.test(t.type))opcionales.add(k);out.properties[k]=migrar(t);}}
 if(typeof out.type==='string'){const m=out.type.match(/^(string|number|integer|boolean|object|array|null)\s+\(opcional\)$/);if(m){out.type=m[1];out.description=[out.description,'Parámetro opcional (anotación heredada).'].filter(Boolean).join(' ');}}
 if(Array.isArray(out.required))out.required=out.required.filter((n:string)=>!opcionales.has(n));
 for(const k of ['anyOf','oneOf','allOf','prefixItems'])if(Array.isArray(out[k]))out[k]=out[k].map(migrar);
 for(const k of ['items','additionalProperties','not','if','then','else','contains','propertyNames'])if(out[k]!==undefined)out[k]=Array.isArray(out[k])?out[k].map(migrar):migrar(out[k]);
 for(const k of ['$defs','definitions','patternProperties','dependentSchemas'])if(out[k])out[k]=Object.fromEntries(Object.entries(out[k]).map(([n,v])=>[n,migrar(v)]));
 return out;
}
export function normalizarEsquemaRemoto(t:any):{type:'object';properties:Record<string,any>;required:string[]}{
 const fuente=t?.parameters??t?.inputSchema??t?.input;
 if(fuente===undefined)return {type:'object',properties:{},required:[]};
 if(!fuente||typeof fuente!=='object'||Array.isArray(fuente))throw Error('Entrada de herramienta inválida: '+String(t?.name||'sin nombre'));
 let s:any;
 if(fuente.type!==undefined||fuente.properties!==undefined||fuente.$ref!==undefined)s=migrar(fuente);
 else{const properties:Record<string,any>={};for(const [k,v]of Object.entries(fuente))properties[k]=typeof v==='string'?{type:v}:v;s=migrar({type:'object',properties,required:Array.isArray(t?.required)?[...t.required]:Object.keys(properties)});}
 validarEsquemaHerramienta(s,'herramienta '+String(t?.name||'sin nombre'));
 if(s.type!=='object')throw Error('Los parámetros deben ser object: '+String(t?.name||'sin nombre'));
 return s;
}
