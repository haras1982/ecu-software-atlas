import { describe, expect, it } from "vitest";
import { groupEcuTypes } from "@/lib/ecu/libraryGroups";
import type { EcuType, SoftwareRecord } from "@/services/ecuTypes";

const ecu = (id: string, code: string, manufacturer: string, brands?: string[]): EcuType => ({
  id,
  code,
  manufacturer,
  mcu: "",
  expectedSizeBytes: 1,
  notes: "",
  ...(brands ? { brands } : {}),
});

describe("groupEcuTypes", () => {
  it("orders brand → manufacturer → ECU, e.g. Kia → Bosch → EDC17C57", () => {
    const g = groupEcuTypes(
      [ecu("e1", "EDC17C57", "Bosch", ["kia"]), ecu("e2", "SID206", "Continental")],
      [],
    );
    expect(g[0]!.brand).toBe("Kia");
    expect(g[0]!.manufacturers[0]!.manufacturer).toBe("Bosch");
    expect(g[0]!.manufacturers[0]!.ecus[0]!.code).toBe("EDC17C57");
    expect(g[1]!.brand).toBe("");
  });
  it("takes brands from linked software too and lists a type under every brand", () => {
    const sw = [{ id: "s", ecuTypeId: "e1", brand: "Hyundai" }] as unknown as SoftwareRecord[];
    const g = groupEcuTypes([ecu("e1", "EDC17C57", "Bosch", ["Kia", "Toyota"])], sw);
    expect(g.map((x) => x.brand)).toEqual(["Hyundai", "Kia", "Toyota"]);
  });
});
