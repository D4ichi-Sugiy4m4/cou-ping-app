import { InstallPrompt } from "@/components/InstallPrompt";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-5 pt-[max(env(safe-area-inset-top),2rem)] pb-[max(env(safe-area-inset-bottom),2rem)]">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">cou-ping</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          レシートのクーポンを登録して、使い忘れを防ぎます。
        </p>
      </header>

      <InstallPrompt />

      <section className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 p-8 text-center dark:border-zinc-700">
        <p className="font-medium">クーポンはまだありません</p>
        <p className="text-sm text-zinc-500">
          登録機能は準備中です。
        </p>
      </section>
    </main>
  );
}
