self.addEventListener("push", event => {
  let data = {};
  try { data = event.data.json(); } catch {}
  event.waitUntil(self.registration.showNotification(data.title || "Tocket reminder", {
    body: data.body || "You have an upcoming event.", data: { url: safeDestination(data.url) }
  }));
});
function safeDestination(value) {
  if(typeof value!=="string" || !value.startsWith("/") || value.startsWith("//"))return "/wallet/inbox";
  const url=new URL(value,self.location.origin);
  return url.origin===self.location.origin?url.pathname+url.search:"/wallet/inbox";
}
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const destination=safeDestination(event.notification.data?.url);
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(async windows => {
    for (const win of windows) if (new URL(win.url).origin === self.location.origin) {
      await win.navigate(destination); return win.focus();
    }
    return clients.openWindow(destination);
  }));
});
