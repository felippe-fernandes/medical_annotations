/**
 * Este app não usa service worker. Este arquivo existe para desinstalar um que tenha
 * ficado em algum aparelho: apaga os caches, remove o registro e recarrega a página.
 * Por isso /sw.js fica fora do redirect do domínio antigo (ver docs/dominio.md):
 * o navegador não atualiza um service worker que responde com redirect.
 */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
      await self.registration.unregister();
      const windows = await self.clients.matchAll({ type: "window" });
      await Promise.all(windows.map((client) => client.navigate(client.url)));
    })()
  );
});
