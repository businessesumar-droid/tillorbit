function Block({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className ?? ""}`} />;
}

export default function AppLoading() {
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <Block className="h-7 w-48" />
        <Block className="h-4 w-80" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="space-y-2 rounded-xl border border-border p-5">
            <Block className="h-3 w-24" />
            <Block className="h-7 w-20" />
          </div>
        ))}
      </div>

      <div className="space-y-3 rounded-xl border border-border p-5">
        <Block className="h-4 w-32" />
        {[0, 1, 2, 3].map((i) => (
          <Block key={i} className="h-10 w-full" />
        ))}
      </div>
    </main>
  );
}
