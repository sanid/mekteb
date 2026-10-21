import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/audit", () => ({ writeAuditLog: vi.fn() }));

import { normaliseCareInfo } from "./care-info-data";

describe("normaliseCareInfo", () => {
  it("keeps at most three contacts and drops empty ones", () => {
    const info = normaliseCareInfo({
      emergency_contacts: [
        { name: "Amina", relation: "Mother", phone: "0151" },
        { name: "", relation: "Uncle", phone: "" },
        { name: "", phone: "0170" },
        { name: "Fourth", phone: "1" },
      ],
      photo_consent: true,
    });
    expect(info.emergency_contacts).toEqual([
      { name: "Amina", relation: "Mother", phone: "0151" },
      { name: "", relation: "", phone: "0170" },
    ]);
  });

  it("turns blank notes into null and keeps consent as given", () => {
    const info = normaliseCareInfo({ emergency_contacts: [], allergies: "  ", medical_notes: "Asthma ", photo_consent: null });
    expect(info.allergies).toBeNull();
    expect(info.medical_notes).toBe("Asthma");
    expect(info.photo_consent).toBeNull();
  });
});
