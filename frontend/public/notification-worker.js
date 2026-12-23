self.addEventListener("push", event => {
  let data = {};
  try { data = event.data.json(); } catch {}
  event.waitUntil(self.registration.showNotification(data.title || "Tocket reminder", {
    body: data.body || "You have an upcoming event.", data: { url: "/wallet/inbox" }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(async windows => {
    for (const win of windows) if (new URL(win.url).origin === self.location.origin) {
      await win.navigate("/wallet/inbox"); return win.focus();
    }
    return clients.openWindow("/wallet/inbox");
  }));
});
