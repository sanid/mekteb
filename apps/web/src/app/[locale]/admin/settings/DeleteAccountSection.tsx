"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { deleteOwnMosque } from "./actions";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
export function DeleteAccountSection({ mosqueName }: { mosqueName: string }) {
  const t = useTranslations("Admin");
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [, startTransition] = useTransition();
  const matches = confirmation === mosqueName;

  if (!open) {
    return (
      <Button
        type="button"
        onClick={() => setOpen(true)}
        variant="destructive"
      >
        {t("deleteAccount")}
      </Button>
    );
  }

  function handleDelete() {
    startTransition(async () => {
      const result = await deleteOwnMosque(confirmation);
      if (result && "error" in result) {
        toast.error(result.error);
      }
      // on success the server action redirects to /login — no client handling needed
    });
  }

  return (
    <div className="rounded-xl border border-danger/30 bg-danger-subtle p-5 space-y-3">
      <p className="text-sm font-semibold text-danger-fg">
        {t("deleteAccountTitle")}
      </p>
      <p className="text-xs text-danger-fg">
        {t("deleteAccountWarning")}
      </p>
      <p className="text-xs text-danger-fg">
        {t("deleteAccountTypeToConfirm", { name: mosqueName })}
      </p>
      <Input
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
        placeholder={mosqueName}
        className="border-danger/30 focus:border-danger focus:ring-danger/20"
      />
      <div className="flex gap-2">
        <Button
          type="button"
          disabled={!matches}
          onClick={handleDelete}
          variant="danger"
        >
          {t("deleteAccountConfirm")}
        </Button>
        <Button
          type="button"
          onClick={() => { setOpen(false); setConfirmation(""); }}
          variant="outline"
          size="xl"
        >
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}
