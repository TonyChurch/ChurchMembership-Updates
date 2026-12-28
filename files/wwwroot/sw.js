// عامل الخدمة: يجعل البرنامج والبوابة قابلين للتثبيت كتطبيق على الموبايل.
// لا يخزّن شيئًا: كل الصفحات تأتي من الخادم مباشرة حتى تبقى البيانات حديثة دائمًا.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => { });

// تنبيه دخول المستخدمين (للإدارة العامة) والبرنامج مغلق
self.addEventListener("push", (event) => {
    let data = {};
    try { data = event.data.json(); } catch { }
    event.waitUntil(self.registration.showNotification(data.title || "عضوية الكنيسة", {
        body: data.body || "", icon: "/images/app/icon-192.png", badge: "/images/app/icon-192.png",
        dir: "rtl", lang: "ar", data: { url: data.url || "/" }
    }));
});
self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
