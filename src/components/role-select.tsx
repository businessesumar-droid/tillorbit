"use client";

import { useState } from "react";
import { RolePermissionsPreview } from "./role-permissions-preview";

export function RoleSelect({
  roles,
  defaultValue,
}: {
  roles: readonly string[];
  defaultValue?: string;
}) {
  const [role, setRole] = useState(defaultValue ?? roles[0]);

  return (
    <div className="space-y-1.5">
      <select
        name="role"
        required
        value={role}
        onChange={(e) => setRole(e.target.value)}
        className="w-full rounded-md border px-3 py-2 text-sm"
      >
        {roles.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <RolePermissionsPreview role={role} />
    </div>
  );
}
