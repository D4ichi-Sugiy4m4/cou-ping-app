# cou-ping-app

レシートクーポン通知アプリ。レシートのクーポンを撮影して登録し、利用可能期間の開始日などにWeb Pushで通知するPWAです。

> 要件・仕様はNotionのWikiで管理しています。

## 技術スタック

- Next.js 16（App Router / TypeScript / Turbopack）
- Tailwind CSS 4
- PWA: Web App Manifest（`src/app/manifest.ts`）＋ Service Worker（`public/sw.js`）
- 予定: Firebase（App Hosting / Auth / Firestore / Cloud Storage / FCM）、Google Cloud Vision、Cloud Scheduler + Cloud Functions

## 開発

Node.js 20.9以上が必要です。

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm run build && npm start
```

Web Pushを手元で試すときは、HTTPSで起動します。

```bash
npx next dev --experimental-https
```

## ディレクトリ構成

```
src/
  app/
    layout.tsx        共通レイアウト（メタデータ、theme-color、Service Worker登録）
    page.tsx          トップ画面（仮）
    manifest.ts       Web App Manifest（/manifest.webmanifest）
    icon.svg          ファビコン
    apple-icon.png    iOSのホーム画面アイコン
  components/
    ServiceWorkerRegister.tsx  /sw.js を登録する
    InstallPrompt.tsx          iOSで「ホーム画面に追加」を案内する
public/
  sw.js               Service Worker（push / notificationclick）
  icons/              PWAアイコン（192px / 512px / maskable）
design/               アイコンの元データ（SVG）
functions/            Cloud Functions（別パッケージ。予算超過時の課金自動停止など）
docs/                 運用手順
```

## 運用

- [予算超過時の課金自動停止（キルスイッチ）](docs/billing-kill-switch.md)

## 注意

このリポジトリは公開されています。サービスアカウントの鍵、VAPID秘密鍵、`.env*` ファイル、許可ユーザーの一覧などの秘密情報はコミットしないでください（`.env*` は `.gitignore` 済み）。
