/**
 * Minimal RFC 4180 CSV reading and writing — enough for spreadsheet
 * round-trips (Excel, Numbers, LibreOffice), with no dependency.
 *
 * German Excel writes `;` as the separator, so `parseCsv` detects it from the
 * first line unless one is given.
 */

export function detectDelimiter(text: string): "," | ";" | "\t" {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = {
    ",": firstLine.split(",").length,
    ";": firstLine.split(";").length,
    "\t": firstLine.split("\t").length,
  };
  if (counts[";"] > counts[","] && counts[";"] >= counts["\t"]) return ";";
  if (counts["\t"] > counts[","]) return "\t";
  return ",";
}

/** Rows of cells. Blank lines are dropped; a leading BOM is ignored. */
export function parseCsv(input: string, delimiter?: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const sep = delimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === "") {
      quoted = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/**
 * One cell, quoted when needed. Cells a spreadsheet would read as a formula
 * (`=`, `+`, `-`, `@`, tab, CR) get a leading apostrophe so exported names
 * can never execute in Excel (CSV injection).
 */
export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",;\n\r\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A whole file, with a BOM so Excel opens UTF-8 (umlauts, č, ş) correctly. */
export function toCsv(rows: unknown[][], delimiter = ","): string {
  return "﻿" + rows.map((r) => r.map(csvCell).join(delimiter)).join("\r\n") + "\r\n";
}
