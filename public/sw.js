// cou-ping の Service Worker（/sw.js、スコープは "/"）。
// 今はWeb Pushの受信と通知タップだけを扱う。FCMとの接続は通知機能のPRで行う。

// install: 新しい sw.js がダウンロードされたときに1回呼ばれる。
// 通常、新しいService Workerは「待機中(waiting)」になり、古いService Workerが
// 動いているタブがすべて閉じられるまで有効にならない。
// skipWaiting() はこの待機を飛ばし、すぐに有効化(activate)へ進める。
// このService Workerはキャッシュを持たないので、古い版と新しい版が混ざっても問題がない。
self.addEventListener("install", () => {
  self.skipWaiting();
});

// activate: 有効化されたときに呼ばれる。
// clients.claim() で、すでに開いているページもすぐにこのService Workerの管理下に置く。
// （これがないと、初回はページを再読み込みするまで管理下に入らない）
self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// push: サーバーから(FCMなどのPushサービス経由で)Push通知が届いたときに呼ばれる。
// アプリを閉じていてもブラウザ/OSがService Workerを起こして実行する。
// 想定するペイロード(JSON): { title, body, url? }
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: "cou-ping", body: event.data.text() };
  }

  const title = data.title || "cou-ping";
  const options = {
    body: data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: data.url || "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// notificationclick: 表示した通知をユーザーがタップしたときに呼ばれる。
// 通知に入れた url（例: クーポン詳細画面）を開く。すでに開いていればそのタブを前面に出す。
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(
    (event.notification.data && event.notification.data.url) || "/",
    self.location.origin,
  ).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windows) {
        if (client.url === targetUrl && "focus" in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })(),
  );
});
