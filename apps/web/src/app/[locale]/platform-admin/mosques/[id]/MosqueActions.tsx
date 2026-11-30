"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { setSubscriptionStatus, deleteMosque } from "./actions";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
type Status = "active" | "trialing" | "suspended" | "canceled";

export function SubscriptionActions({
  mosqueId,
  currentStatus,
}: {
  mosqueId: string;
  currentStatus: string;
}) {
  const t = useTranslations("PlatformAdmin");
  const [, startTransition] = useTransition();

  const actions: { status: Status; labelKey: Parameters<typeof t>[0]; className: string }[] = [
    { status: "active",    labelKey: "activate",           className: "border-success text-success-fg hover:bg-success-subtle hover:text-success-fg" },
    { status: "suspended", labelKey: "suspend",            className: "border-warning text-warning-fg hover:bg-warning-subtle hover:text-warning-fg" },
    { status: "canceled",  labelKey: "cancelSubscription", className: "border-danger text-danger-fg hover:bg-danger-subtle hover:text-danger-fg" },
    { status: "trialing",  labelKey: "restoreTrial",       className: "border-info text-info-fg hover:bg-info-subtle hover:text-info-fg" },
  ];

  function handle(status: Status) {
    startTransition(async () => {
      const result = await setSubscriptionStatus(mosqueId, status);
      if (result && "error" in result) {
        toast.error(result.error);
      } else {
        toast.success(t("statusUpdated"));
      }
    });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {actions.filter((a) => a.status !== currentStatus).map((a) => (
        <Button
          key={a.status}
          type="button"
          onClick={() => handle(a.status)}
          variant="outline"
          size="sm"
          className={a.className}
        >
          {t(a.labelKey)}
        </Button>
      ))}
    </div>
  );
}

export function DeleteMosqueSection({
  mosqueId,
  mosqueName,
}: {
  mosqueId: string;
  mosqueName: string;
}) {
  const t = useTranslations("PlatformAdmin");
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
        size="sm"
      >
        {t("deleteMosqueTitle")}…
      </Button>
    );
  }

  function handleDelete() {
    const fd = new FormData();
    fd.set("mosque_id", mosqueId);
    fd.set("mosque_name", mosqueName);
    fd.set("confirmation", confirmation);
    startTransition(async () => { await deleteMosque(fd); });
  }

  return (
    <div className="rounded-xl border border-danger/30 bg-danger-subtle p-4 space-y-3">
      <p className="text-sm font-semibold text-danger-fg">
        {t("deleteMosqueTitle")}
      </p>
      <p className="text-xs text-danger-fg">
        {t("deleteMosqueWarning")}{" "}
        <strong>{t("deleteMosqueCannotUndo")}</strong>
      </p>
      <p className="text-xs text-danger-fg">
        {t.rich("deleteMosqueTypeToConfirm", {
          name: mosqueName,
          strong: (chunks) => <strong>{chunks}</strong>,
        })}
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
          size="sm"
        >
          {t("deletePermanently")}
        </Button>
        <Button
          type="button"
          onClick={() => { setOpen(false); setConfirmation(""); }}
          variant="outline"
          size="sm"
        >
          {t("cancelAction")}
        </Button>
      </div>
    </div>
  );
}
