self.addEventListener("push", event => {
  let data = {};
  try { data = event.data.json(); } catch {}
  event.waitUntil(self.registration.showNotification(data.title || "Tocket reminder", {
    body: data.body || "You have an upcoming event.", tag: "tocket-event", data: { url: "/wallet" }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(windows => {
    for (const win of windows) if (new URL(win.url).origin === self.location.origin) return win.focus();
    return clients.openWindow("/wallet");
  }));
});
