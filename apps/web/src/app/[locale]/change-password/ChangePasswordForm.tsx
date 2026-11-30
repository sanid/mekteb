"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";

import { changePassword, type ChangePasswordState } from "./actions";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
export default function ChangePasswordForm({
  firstLogin,
}: {
  firstLogin: boolean;
}) {
  const t = useTranslations("Auth");
  const [state, formAction, pending] = useActionState<ChangePasswordState, FormData>(
    changePassword,
    null,
  );

  return (
    <form
      action={formAction}
      className="w-full max-w-sm space-y-5 rounded-xl border border-card-border bg-card p-6 shadow-lg"
    >
      <div>
        <h1 className="text-xl font-semibold">{t("changePassword")}</h1>
        {firstLogin ? (
          <p className="mt-1 text-sm text-muted">
            {t("setPermanent")}
          </p>
        ) : null}
      </div>

      <label className="block space-y-1">
        <span className="text-sm font-medium">{t("currentPassword")}</span>
        <Input
          type="password"
          name="current_password"
          required
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">{t("newPassword")}</span>
        <Input
          type="password"
          name="new_password"
          required
          minLength={8}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-sm font-medium">{t("confirmPassword")}</span>
        <Input
          type="password"
          name="confirm_password"
          required
          minLength={8}
        />
      </label>

      {state && !state.ok ? (
        <p className="text-sm text-danger-fg" role="alert">
          {state.error}
        </p>
      ) : null}

      <Button
        disabled={pending}
        size="xl"
        className="w-full"
        type="submit"
      >
        {pending ? t("updating") : t("updatePassword")}
      </Button>
    </form>
  );
}
