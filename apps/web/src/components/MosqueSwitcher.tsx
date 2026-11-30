"use client";

import { useTransition } from "react";

import { switchActiveMosque } from "@/lib/mosque-actions";

/** Shown above a portal's nav when the user belongs to more than one mosque. */
export function MosqueSwitcher({
  mosques,
  activeMosqueId,
  portal,
}: {
  mosques: { id: string; name: string }[];
  activeMosqueId: string;
  /** The portal to reload in the chosen mosque. */
  portal: "admin" | "teacher" | "examiner" | "parent";
}) {
  const [isPending, startTransition] = useTransition();

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value;
    startTransition(async () => {
      await switchActiveMosque(id, portal);
    });
  }

  return (
    <select
      value={activeMosqueId}
      onChange={handleChange}
      disabled={isPending}
      className="w-full rounded border border-card-border bg-background px-2 py-1.5 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/20 disabled:opacity-50 cursor-pointer"
    >
      {mosques.map((m) => (
        <option key={m.id} value={m.id}>
          {m.name}
        </option>
      ))}
    </select>
  );
}
