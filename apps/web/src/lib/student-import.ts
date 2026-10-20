import { parseCsv } from "@/lib/csv";

/**
 * Bulk student import: turns an uploaded CSV into validated rows.
 *
 * Shared by the client preview and the server action, which re-validates —
 * the browser's verdict is never trusted.
 */

export const IMPORT_MAX_ROWS = 500;

export type ImportField =
  | "student_name"
  | "date_of_birth"
  | "group"
  | "parent_name"
  | "parent_email"
  | "parent_phone"
  | "parent_relation";

export const IMPORT_FIELDS: ImportField[] = [
  "student_name",
  "date_of_birth",
  "group",
  "parent_name",
  "parent_email",
  "parent_phone",
  "parent_relation",
];

/** Header spellings accepted per field (compared lower-cased, without spaces/_/-). */
const HEADER_ALIASES: Record<ImportField, string[]> = {
  student_name: ["studentname", "student", "name", "fullname", "schüler", "schülername", "kind", "učenik", "ime", "öğrenci", "öğrenciadı"],
  date_of_birth: ["dateofbirth", "dob", "birthday", "geburtsdatum", "datumrođenja", "doğumtarihi"],
  group: ["group", "gruppe", "klasse", "grupa", "grup", "sınıf"],
  parent_name: ["parentname", "parent", "elternteil", "eltern", "elternname", "roditelj", "veli", "veliadı"],
  parent_email: ["parentemail", "email", "e-mail", "elternemail", "roditeljemail", "veliemail", "eposta"],
  parent_phone: ["parentphone", "phone", "telefon", "elterntelefon", "velitelefon"],
  parent_relation: ["parentrelation", "relation", "beziehung", "srodstvo", "yakınlık"],
};

export type ImportRow = Record<ImportField, string>;

export type ImportErrorCode =
  | "name_missing"
  | "dob_invalid"
  | "email_invalid"
  | "parent_name_missing"
  | "parent_email_missing";

export type ValidatedRow = {
  line: number;
  data: ImportRow & { date_of_birth: string };
  errors: ImportErrorCode[];
};

export type ParsedImport =
  | { ok: true; rows: ValidatedRow[]; unknownHeaders: string[] }
  | { ok: false; error: "empty" | "no_name_column" | "too_many_rows" };

function normaliseHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[\s_\-.]/g, "");
}

export function mapHeaders(headers: string[]): { index: Partial<Record<ImportField, number>>; unknown: string[] } {
  const index: Partial<Record<ImportField, number>> = {};
  const unknown: string[] = [];
  headers.forEach((h, i) => {
    const n = normaliseHeader(h);
    const field = IMPORT_FIELDS.find(
      (f) => index[f] === undefined && (n === f.replace(/_/g, "") || HEADER_ALIASES[f].includes(n)),
    );
    if (field) index[field] = i;
    else if (h.trim()) unknown.push(h.trim());
  });
  return { index, unknown };
}

/** ISO date from `YYYY-MM-DD`, `DD.MM.YYYY` or `DD/MM/YYYY`; "" when empty, null when unreadable. */
export function normaliseDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return "";
  let y: number, m: number, d: number;
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  if (match) {
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else if ((match = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s))) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    return null;
  }
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  if (y < 1900 || y > 2100) return null;
  return date.toISOString().slice(0, 10);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRow(raw: ImportRow, line: number): ValidatedRow {
  const data = Object.fromEntries(
    IMPORT_FIELDS.map((f) => [f, (raw[f] ?? "").trim()]),
  ) as ImportRow;
  data.parent_email = data.parent_email.toLowerCase();
  const errors: ImportErrorCode[] = [];

  if (!data.student_name) errors.push("name_missing");
  const dob = normaliseDate(data.date_of_birth);
  if (dob === null) errors.push("dob_invalid");
  if (data.parent_email && !EMAIL_RE.test(data.parent_email)) errors.push("email_invalid");
  if (data.parent_email && !data.parent_name) errors.push("parent_name_missing");
  if (data.parent_name && !data.parent_email) errors.push("parent_email_missing");

  return { line, data: { ...data, date_of_birth: dob ?? data.date_of_birth }, errors };
}

export function parseStudentImport(text: string): ParsedImport {
  const table = parseCsv(text);
  if (table.length < 2) return { ok: false, error: "empty" };
  const { index, unknown } = mapHeaders(table[0]);
  if (index.student_name === undefined) return { ok: false, error: "no_name_column" };
  const body = table.slice(1);
  if (body.length > IMPORT_MAX_ROWS) return { ok: false, error: "too_many_rows" };

  const rows = body.map((cells, i) => {
    const raw = Object.fromEntries(
      IMPORT_FIELDS.map((f) => [f, index[f] === undefined ? "" : (cells[index[f]!] ?? "")]),
    ) as ImportRow;
    return validateRow(raw, i + 2);
  });
  return { ok: true, rows, unknownHeaders: unknown };
}

export const IMPORT_TEMPLATE_HEADERS = IMPORT_FIELDS;
export const IMPORT_TEMPLATE_EXAMPLE = [
  "Amina Hadžić",
  "2016-03-14",
  "Group A",
  "Selma Hadžić",
  "selma@example.com",
  "+49 151 2345678",
  "mother",
];
