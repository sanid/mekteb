import { getTranslations } from "next-intl/server";
import { Upload } from "lucide-react";

import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/PageHeader";

import { StudentImport } from "./StudentImport";

export default async function StudentImportPage() {
  await requireAdmin();
  const t = await getTranslations("Admin");
  return (
    <div className="space-y-8 max-w-5xl">
      <PageHeader
        icon={<Upload className="h-5 w-5" />}
        title={t("importCsv")}
        description={t("importIntro")}
        breadcrumbs={[
          { href: "/admin", label: t("overview") },
          { href: "/admin/students", label: t("students") },
          { label: t("importCsv") },
        ]}
      />
      <StudentImport />
    </div>
  );
}
