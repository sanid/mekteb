"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { buttonVariants } from "@/components/ui/button";
import { listCard } from "@/components/ui/surfaces";
import { cn } from "@/lib/utils";
import { toCsv } from "@/lib/csv";
import {
  IMPORT_TEMPLATE_EXAMPLE,
  IMPORT_TEMPLATE_HEADERS,
  parseStudentImport,
  type ValidatedRow,
} from "@/lib/student-import";

import { importStudents, type ImportResult } from "./actions";

function download(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function StudentImport() {
  const t = useTranslations("Admin");
  const [rows, setRows] = useState<ValidatedRow[] | null>(null);
  const [unknownHeaders, setUnknownHeaders] = useState<string[]>([]);
  const [result, setResult] = useState<Extract<ImportResult, { ok: true }> | null>(null);
  const [pending, startTransition] = useTransition();

  const note = (code: string) => t(`importNote_${code}` as "importNote_name_missing");

  async function onFile(file: File | undefined) {
    setResult(null);
    setRows(null);
    if (!file) return;
    const parsed = parseStudentImport(await file.text());
    if (!parsed.ok) {
      toast.error(t(`importError_${parsed.error}` as "importError_empty"));
      return;
    }
    setRows(parsed.rows);
    setUnknownHeaders(parsed.unknownHeaders);
  }

  const valid = (rows ?? []).filter((r) => r.errors.length === 0);

  function submit() {
    startTransition(async () => {
      const res = await importStudents(valid.map((r) => ({ ...r.data, line: r.line })));
      if ("error" in res) {
        toast.error(t(`importError_${res.error}` as "importError_empty"));
        return;
      }
      setResult(res);
      setRows(null);
      const created = res.rows.filter((r) => r.status === "created").length;
      toast.success(t("importDone", { count: created }));
    });
  }

  if (result) {
    return (
      <div className="space-y-6">
        {result.credentials.length > 0 ? (
          <section className="space-y-3 rounded-xl border border-warning/40 bg-warning-subtle p-4">
            <h2 className="text-base font-semibold">{t("importCredentialsTitle")}</h2>
            <p className="text-sm">{t("importCredentialsHint")}</p>
            <button
              type="button"
              className={buttonVariants({ size: "sm" })}
              onClick={() =>
                download(
                  "parent-logins.csv",
                  toCsv([
                    [t("importColParent"), "Email", t("importColPassword")],
                    ...result.credentials.map((c) => [c.name, c.email, c.tempPassword]),
                  ]),
                )
              }
            >
              <Download className="h-4 w-4" />
              {t("importDownloadCredentials")}
            </button>
          </section>
        ) : null}
        <ul className={listCard}>
          {result.rows.map((r) => (
            <li key={r.line} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-medium">
                  <span className="text-muted tabular-nums">#{r.line}</span> {r.studentName || "—"}
                </div>
                {r.notes.length > 0 ? (
                  <div className="text-xs text-muted">{r.notes.map(note).join(" · ")}</div>
                ) : null}
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold",
                  r.status === "created" ? "bg-success-subtle text-success-fg" : "bg-danger-subtle text-danger-fg",
                )}
              >
                {r.status === "created" ? t("importCreated") : t("importSkipped")}
              </span>
            </li>
          ))}
        </ul>
        <button type="button" className={buttonVariants({ variant: "outline" })} onClick={() => setResult(null)}>
          {t("importAnother")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border border-card-border bg-card p-4">
        <p className="text-sm text-muted">{t("importColumnsHint")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <label className={cn(buttonVariants(), "cursor-pointer")}>
            {t("importChooseFile")}
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <button
            type="button"
            className={buttonVariants({ variant: "outline" })}
            onClick={() => download("students-template.csv", toCsv([IMPORT_TEMPLATE_HEADERS, IMPORT_TEMPLATE_EXAMPLE]))}
          >
            <Download className="h-4 w-4" />
            {t("importTemplate")}
          </button>
        </div>
      </section>

      {rows ? (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              {t("importPreviewSummary", { valid: valid.length, invalid: rows.length - valid.length })}
            </p>
            <button
              type="button"
              className={buttonVariants()}
              disabled={pending || valid.length === 0}
              onClick={submit}
            >
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t("importSubmit", { count: valid.length })}
            </button>
          </div>
          {unknownHeaders.length > 0 ? (
            <p className="text-xs text-muted">{t("importIgnoredColumns", { columns: unknownHeaders.join(", ") })}</p>
          ) : null}
          <div className="overflow-x-auto rounded-xl border border-card-border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-surface text-left text-xs text-muted">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">{t("importColStudent")}</th>
                  <th className="px-3 py-2">{t("importColDob")}</th>
                  <th className="px-3 py-2">{t("importColGroup")}</th>
                  <th className="px-3 py-2">{t("importColParent")}</th>
                  <th className="px-3 py-2">{t("importColStatus")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border bg-card">
                {rows.map((r) => (
                  <tr key={r.line} className={r.errors.length ? "bg-danger-subtle/40" : undefined}>
                    <td className="px-3 py-2 tabular-nums text-muted">{r.line}</td>
                    <td className="px-3 py-2 font-medium">{r.data.student_name || "—"}</td>
                    <td className="px-3 py-2">{r.data.date_of_birth || "—"}</td>
                    <td className="px-3 py-2">{r.data.group || "—"}</td>
                    <td className="px-3 py-2">
                      {r.data.parent_name ? `${r.data.parent_name} <${r.data.parent_email}>` : "—"}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {r.errors.length ? (
                        <span className="text-danger-fg">{r.errors.map(note).join(" · ")}</span>
                      ) : (
                        <span className="text-success-fg">{t("importRowOk")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
