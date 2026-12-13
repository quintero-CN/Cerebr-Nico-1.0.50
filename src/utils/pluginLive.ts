import { fetchExtensions, type ExtensionInfo } from "./extensionHost";
export function subscribePluginChanges(update: (list: ExtensionInfo[]) => void, intervalMs = 2000): () => void {
  let stopped=false, timer: ReturnType<typeof setTimeout> | undefined, signature="";
  const poll=async () => {
    try {
      const list=await fetchExtensions();
      // fetch failure must not remove installed panels.
      if (list.length || signature === "" || navigator.onLine) {
        const next=JSON.stringify(list);
        if (!stopped && next!==signature) { signature=next; update(list); }
      }
    } catch { /* caída temporal: preservar el último catálogo */ } finally { if (!stopped) timer=setTimeout(poll,intervalMs); }
  };
  void poll(); return () => {stopped=true;if(timer)clearTimeout(timer);};
}
