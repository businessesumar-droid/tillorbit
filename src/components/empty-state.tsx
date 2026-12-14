import type { LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-muted-foreground">
      <Icon className="size-8 text-muted-foreground/50" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
