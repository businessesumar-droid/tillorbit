import { LogoMark } from "@/components/logo";

export default function AppLoading() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4">
      <LogoMark className="size-8 animate-pulse" />
    </main>
  );
}
