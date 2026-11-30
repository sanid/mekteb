import { describe, expect, it } from "vitest";

import { chooseMosque, mosqueOptions } from "./mosque-choice";

const rows = [
  { mosque_id: "a", mosques: { name: "Al-Nour" } },
  { mosque_id: "b", mosques: { name: "Bilal" } },
];

describe("chooseMosque", () => {
  it("takes the first (oldest) row with no preference", () => {
    expect(chooseMosque(rows)?.mosque_id).toBe("a");
  });

  it("follows the preferred mosque when the user belongs to it", () => {
    expect(chooseMosque(rows, { preferred: "b" })?.mosque_id).toBe("b");
  });

  it("ignores a preferred mosque the user does not belong to", () => {
    expect(chooseMosque(rows, { preferred: "zzz" })?.mosque_id).toBe("a");
  });

  it("locks to the required (subdomain) mosque over the preference", () => {
    expect(chooseMosque(rows, { required: "b", preferred: "a" })?.mosque_id).toBe("b");
  });

  it("matches nothing when the required mosque is not one of the user's", () => {
    expect(chooseMosque(rows, { required: "zzz" })).toBeNull();
  });

  it("returns null for no rows", () => {
    expect(chooseMosque([], { preferred: "a" })).toBeNull();
  });
});

describe("mosqueOptions", () => {
  it("lists each mosque once, in row order", () => {
    expect(mosqueOptions([...rows, rows[0]])).toEqual([
      { id: "a", name: "Al-Nour" },
      { id: "b", name: "Bilal" },
    ]);
  });
});
