"use client";

import { useSyncExternalStore } from "react";

// unknown: サーバー側での描画中（ブラウザの情報がまだ読めない）
// installed: ホーム画面から起動されている
// ios: iPhone/iPadのブラウザで開かれている（未インストール）
// other: それ以外（PC、Androidのブラウザなど）
type InstallState = "unknown" | "installed" | "ios" | "other";

// 「インストール済みか」と「iOSか」を判定する。
function getInstallState(): InstallState {
  const isStandalone =
    // ホーム画面から起動したPWAは display-mode が standalone になる（manifestの display 設定）
    window.matchMedia("(display-mode: standalone)").matches ||
    // 古いiOS向け: ホーム画面から起動すると navigator.standalone が true になる（iOS独自）
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (isStandalone) return "installed";

  const isIOS =
    // ブラウザが名乗る文字列(User-Agent)に iPhone などが含まれるか
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPadOS 13以降はMacを名乗るため、「Macなのにタッチ操作できる」でiPadと判定する
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return isIOS ? "ios" : "other";
}

// useSyncExternalStore に渡す購読関数。
// display-mode が変わったら(インストールしてアプリとして開き直した等) onChange を呼び、
// Reactに getInstallState() を読み直させる。戻り値は購読の解除処理。
function subscribe(onChange: () => void) {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// iOSでは、ホーム画面に追加したPWAでしかWeb Pushを受け取れない。
// そのため、iOSで未インストールのときだけ「ホーム画面に追加」の手順を表示する。
export function InstallPrompt() {
  // useSyncExternalStore: React外の値(ブラウザの状態)を安全に読むためのフック。
  // 第3引数はサーバー側で描画するときの値。サーバーには window がないので "unknown" を返し、
  // ブラウザで読み込まれた後に本当の値で描画し直す（描画結果の食い違いを防ぐ）。
  const state = useSyncExternalStore(
    subscribe,
    getInstallState,
    (): InstallState => "unknown",
  );

  if (state !== "ios") return null;

  return (
    <section className="rounded-2xl border border-orange-200 bg-orange-50 p-4 text-sm leading-6 text-orange-900">
      <h2 className="mb-1 font-semibold">ホーム画面に追加してください</h2>
      <p>
        iPhoneで通知を受け取るには、Safariの共有ボタン（四角から上向きの矢印が出ているアイコン）から「ホーム画面に追加」を選び、追加したアイコンから開いてください。
      </p>
    </section>
  );
}
