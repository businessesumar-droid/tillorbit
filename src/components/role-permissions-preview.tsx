import { Check, X } from "lucide-react";
import { ROLE_DESCRIPTIONS } from "@/lib/role-permissions";

export function RolePermissionsPreview({ role }: { role: string }) {
  const info = ROLE_DESCRIPTIONS[role];
  if (!info) return null;

  return (
    <div className="space-y-1.5 rounded-md border bg-muted/40 p-3 text-xs">
      {info.can.map((line) => (
        <p key={line} className="flex items-start gap-1.5">
          <Check className="mt-0.5 size-3.5 shrink-0 text-green-700" />
          {line}
        </p>
      ))}
      {info.cannot.map((line) => (
        <p key={line} className="flex items-start gap-1.5 text-muted-foreground">
          <X className="mt-0.5 size-3.5 shrink-0" />
          {line}
        </p>
      ))}
    </div>
  );
}
