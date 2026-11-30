"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { cancelSubscription, reactivateSubscription } from "./actions";
import { formatDateShort } from "@/lib/format";

import { Button } from "@/components/ui/button";
export function CancelButton({ cancelsAt, downgradeToFree }: { cancelsAt: string | null; downgradeToFree: boolean }) {
  const locale = useLocale();
  const t = useTranslations("Billing");
  const [, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  const isPendingCancel = cancelsAt !== null;

  if (isPendingCancel) {
    return (
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs text-muted">
          {downgradeToFree
            ? t("downgradesToFreeOn", { date: formatDateShort(cancelsAt, locale) })
            : t("cancelsOn", { date: formatDateShort(cancelsAt, locale) })}
        </span>
        <Button
          type="button"
          onClick={() =>
            startTransition(async () => {
              const r = await reactivateSubscription();
              if ("error" in r) toast.error(r.error);
              else toast.success(t("reactivated"));
            })
          }
          variant="outline"
          size="sm"
        >
          {t("reactivate")}
        </Button>
      </div>
    );
  }

  if (confirming) {
    return (
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs text-muted">{t("cancelConfirm")}</span>
        <Button
          type="button"
          onClick={() => {
            setConfirming(false);
            startTransition(async () => {
              const r = await cancelSubscription();
              if ("error" in r) toast.error(r.error);
              else toast.success(t("cancelScheduled"));
            });
          }}
          variant="destructive"
          size="sm"
        >
          {t("confirmCancel")}
        </Button>
        <Button
          type="button"
          onClick={() => setConfirming(false)}
          variant="ghost"
          size="sm"
        >
          {t("keepPlan")}
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      onClick={() => setConfirming(true)}
      variant="destructive"
      size="sm"
    >
      {t("cancelSubscription")}
    </Button>
  );
}
