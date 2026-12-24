import { lazy } from "react";

const RELOAD_STORAGE_KEY = "pedemuleke_chunk_reload_at";

/**
 * Wrapper sobre React.lazy que recarrega a página 1 única vez se um chunk antigo
 * deixar de existir após um novo deploy em produção.
 */
export function lazyWithRetry(importer) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (error) {
      if (typeof window !== "undefined") {
        const lastReload = Number(sessionStorage.getItem(RELOAD_STORAGE_KEY) || 0);
        const now = Date.now();
        // Só recarrega automaticamente se não recarregou nos últimos 15 segundos
        if (!lastReload || now - lastReload > 15000) {
          sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
          try {
            if ("caches" in window) {
              const keys = await caches.keys();
              await Promise.all(
                keys.filter((k) => k.startsWith("pedemuleke-admin-")).map((k) => caches.delete(k))
              );
            }
          } catch {}
          window.location.reload();
          return new Promise(() => {});
        }
      }
      throw error;
    }
  });
}
