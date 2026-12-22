import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // headers(): レスポンスにHTTPヘッダーを付ける設定。source に一致するURLに適用される。
  async headers() {
    return [
      {
        // 全ページ共通のセキュリティヘッダー
        // - X-Content-Type-Options: nosniff
        //     ブラウザにファイルの種類を推測させない（画像に見せかけたスクリプトの実行などを防ぐ）
        // - X-Frame-Options: DENY
        //     他サイトの iframe に埋め込ませない（クリックジャッキング対策）
        // - Referrer-Policy: strict-origin-when-cross-origin
        //     外部サイトへのリンクでは、URLのパスを送らずドメインだけを送る
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
      {
        // Service Worker（/sw.js）専用のヘッダー
        // - Content-Type: JavaScriptとして配信する（違うとブラウザが登録を拒否する）
        // - Cache-Control: キャッシュさせず、sw.js を更新したら必ず最新版を取りに行かせる
        // - Content-Security-Policy: sw.js から読み込めるスクリプトを同じドメインのものに限る
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
