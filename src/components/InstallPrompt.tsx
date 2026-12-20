"use client";

import { useSyncExternalStore } from "react";

type InstallState = "unknown" | "installed" | "ios" | "other";

function getInstallState(): InstallState {
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    // iOS Safari exposes this non-standard flag for home screen apps
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (isStandalone) return "installed";

  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    // iPadOS reports itself as Mac; detect it by touch support
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return isIOS ? "ios" : "other";
}

function subscribe(onChange: () => void) {
  const query = window.matchMedia("(display-mode: standalone)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// On iOS, Web Push only works after the app is added to the home screen,
// so show instructions there until it is installed.
export function InstallPrompt() {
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
