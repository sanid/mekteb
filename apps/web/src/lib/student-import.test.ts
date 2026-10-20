import { describe, expect, it } from "vitest";

import { csvCell, parseCsv, toCsv } from "./csv";
import { normaliseDate, parseStudentImport } from "./student-import";

describe("parseCsv", () => {
  it("handles quotes, escaped quotes, newlines in cells and CRLF", () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi""\nthere"\r\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"\nthere'],
    ]);
  });

  it("detects semicolons (German Excel) and strips the BOM", () => {
    expect(parseCsv("﻿Name;Gruppe\nAmina;A\n")).toEqual([
      ["Name", "Gruppe"],
      ["Amina", "A"],
    ]);
  });

  it("drops blank lines", () => {
    expect(parseCsv("a\n\n,\nb\n")).toEqual([["a"], ["b"]]);
  });
});

describe("csvCell / toCsv", () => {
  it("neutralises formula injection and quotes separators", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-1")).toBe("'-1");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell(null)).toBe("");
  });

  it("round-trips through parseCsv", () => {
    const rows = [["Name", "Note"], ["Hadžić", 'multi\nline "quoted"']];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
});

describe("normaliseDate", () => {
  it("accepts ISO and European formats", () => {
    expect(normaliseDate("2016-03-04")).toBe("2016-03-04");
    expect(normaliseDate("4.3.2016")).toBe("2016-03-04");
    expect(normaliseDate("04/03/2016")).toBe("2016-03-04");
    expect(normaliseDate("")).toBe("");
  });

  it("rejects impossible dates", () => {
    expect(normaliseDate("31.02.2016")).toBeNull();
    expect(normaliseDate("2016/03/04")).toBeNull();
    expect(normaliseDate("01.01.1800")).toBeNull();
  });
});

describe("parseStudentImport", () => {
  it("maps localised headers and validates rows", () => {
    const csv = [
      "Schüler;Geburtsdatum;Gruppe;Elternteil;E-Mail;Telefon;Beziehung;Extra",
      "Amina;14.03.2016;Group A;Selma;SELMA@example.com;123;mother;x",
      ";99.99.2016;;Omar;;;;",
    ].join("\n");
    const result = parseStudentImport(csv);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.unknownHeaders).toEqual(["Extra"]);
    expect(result.rows[0].errors).toEqual([]);
    expect(result.rows[0].data).toMatchObject({
      student_name: "Amina",
      date_of_birth: "2016-03-14",
      group: "Group A",
      parent_email: "selma@example.com",
    });
    expect(result.rows[1].line).toBe(3);
    expect(result.rows[1].errors).toEqual(["name_missing", "dob_invalid", "parent_email_missing"]);
  });

  it("requires a name column and at least one data row", () => {
    expect(parseStudentImport("Group\nA")).toEqual({ ok: false, error: "no_name_column" });
    expect(parseStudentImport("Name\n")).toEqual({ ok: false, error: "empty" });
  });
});
