import { describe, expect, it } from "vitest";
import { brandOptions, catalogAdd, catalogRemove, manufacturerOptions } from "@/lib/ecu/libraryGroups";
import type { EcuType } from "@/services/ecuTypes";

const ecu = (o: Partial<EcuType>): EcuType =>
  ({ id: "e1", code: "EDC17C57", manufacturer: "Bosch", mcu: "", expectedSizeBytes: 1, notes: "", ...o }) as EcuType;

describe("brand / manufacturer catalog", () => {
  it("a user-added brand appears in the list", () => {
    expect(brandOptions(catalogAdd(undefined, "Brands", "Chery"), [], [])).toContain("Chery");
  });
  it("a removed brand disappears from the list", () => {
    expect(brandOptions(catalogRemove(undefined, "Brands", "Kia"), [], [])).not.toContain("Kia");
  });
  it("re-adding a removed brand brings it back", () => {
    const c = catalogAdd(catalogRemove(undefined, "Brands", "Kia"), "Brands", "Kia");
    expect(brandOptions(c, [], [])).toContain("Kia");
  });
  it("a removed manufacturer still shows while an ECU type uses it", () => {
    const c = catalogRemove(undefined, "Manufacturers", "Bosch");
    expect(manufacturerOptions(c, [ecu({})])).toContain("Bosch");
    expect(manufacturerOptions(c, [])).not.toContain("Bosch");
  });
});
