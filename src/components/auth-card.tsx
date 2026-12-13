import { Logo } from "@/components/logo";

export function AuthCard({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,oklch(0.4_0.16_274/0.5),transparent)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -bottom-24 size-96 rounded-full bg-indigo-500/20 blur-3xl"
      />

      <div className="relative w-full max-w-sm space-y-6">
        <div className="flex justify-center">
          <Logo markClassName="size-9" wordmarkClassName="text-xl font-semibold text-white" />
        </div>

        <div className="space-y-6 rounded-2xl border border-white/10 bg-white p-8 shadow-2xl shadow-black/40">
          {children}
        </div>
      </div>
    </main>
  );
}
