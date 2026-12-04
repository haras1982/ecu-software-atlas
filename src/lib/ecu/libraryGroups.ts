import { KNOWN_MANUFACTURERS, type EcuType, type SoftwareRecord } from "@/services/ecuTypes";
import type { CatalogEdits } from "@/services/ecuStorageService";

export const NO_BRAND = "";

/** Common vehicle brands offered in the brand dropdown. */
export const KNOWN_BRANDS = [
  "Volkswagen",
  "Audi",
  "Seat",
  "Skoda",
  "BMW",
  "Mercedes-Benz",
  "Renault",
  "Peugeot",
  "Citroën",
  "Ford",
  "Opel",
  "Fiat",
  "Toyota",
  "Hyundai",
  "Kia",
  "Nissan",
] as const;

/** Case-, accent- and whitespace-insensitive comparison key for a brand. */
export const brandKey = (b: string): string =>
  b
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

/** Canonical spelling: a known brand's official spelling, otherwise the trimmed input with single spaces. */
export function normalizeBrand(input: string | undefined): string {
  const t = (input ?? "").replace(/\s+/g, " ").trim();
  if (!t) return NO_BRAND;
  return KNOWN_BRANDS.find((k) => brandKey(k) === brandKey(t)) ?? t;
}
export const UNKNOWN_ECU = "?";

export interface EcuGroup {
  ecuCode: string;
  records: SoftwareRecord[];
}
export interface ManufacturerGroup {
  manufacturer: string;
  ecus: EcuGroup[];
}
export interface BrandGroup {
  /** Empty string = records without a brand (legacy). */
  brand: string;
  manufacturers: ManufacturerGroup[];
}

/** Browse order: brand → manufacturer → ECU code → file (record). Legacy records without a brand go last. */
export function groupLibrary(software: SoftwareRecord[], ecuTypes: EcuType[]): BrandGroup[] {
  const brands = new Map<string, Map<string, Map<string, SoftwareRecord[]>>>();
  const seen = new Map<string, string>(); // brandKey -> display spelling (first seen)
  for (const s of software) {
    const ecu = ecuTypes.find((e) => e.id === s.ecuTypeId);
    const canon = normalizeBrand(s.brand);
    const bk = brandKey(canon);
    if (!seen.has(bk)) seen.set(bk, canon);
    const b = seen.get(bk) ?? canon;
    const m = ecu?.manufacturer ?? UNKNOWN_ECU;
    const c = ecu?.code ?? UNKNOWN_ECU;
    const bm = brands.get(b) ?? new Map();
    const mm = bm.get(m) ?? new Map();
    const list = mm.get(c) ?? [];
    list.push(s);
    mm.set(c, list);
    bm.set(m, mm);
    brands.set(b, bm);
  }
  const cmp = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });
  return [...brands.entries()]
    .sort(([a], [b]) => (a === NO_BRAND ? 1 : b === NO_BRAND ? -1 : cmp(a, b)))
    .map(([brand, ms]) => ({
      brand,
      manufacturers: [...ms.entries()]
        .sort(([a], [b]) => cmp(a, b))
        .map(([manufacturer, cs]) => ({
          manufacturer,
          ecus: [...cs.entries()]
            .sort(([a], [b]) => cmp(a, b))
            .map(([ecuCode, records]) => ({ ecuCode, records })),
        })),
    }));
}

export interface EcuTypeManufacturerGroup {
  manufacturer: string;
  ecus: EcuType[];
}
export interface EcuTypeBrandGroup {
  /** Empty string = ECU types with no brand. */
  brand: string;
  manufacturers: EcuTypeManufacturerGroup[];
}

/** Brands of an ECU type: its own list plus brands of linked software records, deduplicated case-insensitively. */
export function ecuBrands(ecu: EcuType, software: SoftwareRecord[]): string[] {
  const out = new Map<string, string>();
  const all = [
    ...(ecu.brands ?? []),
    ...software.filter((s) => s.ecuTypeId === ecu.id).map((s) => s.brand ?? ""),
  ];
  for (const raw of all) {
    const b = normalizeBrand(raw);
    if (b && !out.has(brandKey(b))) out.set(brandKey(b), b);
  }
  return [...out.values()];
}

/** ECU types page order: brand → manufacturer → ECU code. A type fitted to several brands appears under each. */
export function groupEcuTypes(
  ecuTypes: EcuType[],
  software: SoftwareRecord[],
): EcuTypeBrandGroup[] {
  const brands = new Map<string, { brand: string; ms: Map<string, EcuType[]> }>();
  for (const e of ecuTypes) {
    const bs = ecuBrands(e, software);
    for (const b of bs.length ? bs : [NO_BRAND]) {
      const k = brandKey(b);
      const g = brands.get(k) ?? { brand: b, ms: new Map<string, EcuType[]>() };
      const m = e.manufacturer.trim() || UNKNOWN_ECU;
      g.ms.set(m, [...(g.ms.get(m) ?? []), e]);
      brands.set(k, g);
    }
  }
  const cmp = (a: string, b: string) => a.localeCompare(b, "en", { sensitivity: "base" });
  return [...brands.values()]
    .sort((a, b) => (a.brand === NO_BRAND ? 1 : b.brand === NO_BRAND ? -1 : cmp(a.brand, b.brand)))
    .map(({ brand, ms }) => ({
      brand,
      manufacturers: [...ms.entries()]
        .sort(([a], [b]) => cmp(a, b))
        .map(([manufacturer, ecus]) => ({
          manufacturer,
          ecus: [...ecus].sort((a, b) => cmp(a.code, b.code)),
        })),
    }));
}

const uniqBy = (list: string[]): string[] => {
  const out = new Map<string, string>();
  for (const raw of list) {
    const b = raw.replace(/\s+/g, " ").trim();
    if (b && !out.has(brandKey(b))) out.set(brandKey(b), b);
  }
  return [...out.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
};

/** Brand pick list: known brands + user-added + brands in use, minus user-removed ones. */
export function brandOptions(
  catalog: CatalogEdits | undefined,
  ecuTypes: EcuType[],
  software: SoftwareRecord[],
): string[] {
  const removed = new Set((catalog?.removedBrands ?? []).map(brandKey));
  const used = [...ecuTypes.flatMap((e) => e.brands ?? []), ...software.map((s) => s.brand ?? "")];
  return uniqBy(
    [...KNOWN_BRANDS, ...(catalog?.addedBrands ?? []), ...used].map((b) => normalizeBrand(b)),
  ).filter((b) => !removed.has(brandKey(b)) || used.some((u) => brandKey(u) === brandKey(b)));
}

/** ECU manufacturer pick list: known + user-added + in use, minus user-removed ones not in use. */
export function manufacturerOptions(
  catalog: CatalogEdits | undefined,
  ecuTypes: EcuType[],
): string[] {
  const removed = new Set((catalog?.removedManufacturers ?? []).map(brandKey));
  const used = ecuTypes.map((e) => e.manufacturer);
  return uniqBy([...KNOWN_MANUFACTURERS, ...(catalog?.addedManufacturers ?? []), ...used]).filter(
    (m) => !removed.has(brandKey(m)) || used.some((u) => brandKey(u) === brandKey(m)),
  );
}

/** Returns catalog edits with `name` added (and un-removed) in the given list pair. */
export function catalogAdd(
  c: CatalogEdits | undefined,
  kind: "Brands" | "Manufacturers",
  name: string,
): CatalogEdits {
  const k = brandKey(name);
  const added = (c?.[`added${kind}`] ?? []).filter((x) => brandKey(x) !== k);
  const removed = (c?.[`removed${kind}`] ?? []).filter((x) => brandKey(x) !== k);
  return { ...c, [`added${kind}`]: [...added, name], [`removed${kind}`]: removed };
}

/** Returns catalog edits with `name` removed from the given list pair. */
export function catalogRemove(
  c: CatalogEdits | undefined,
  kind: "Brands" | "Manufacturers",
  name: string,
): CatalogEdits {
  const k = brandKey(name);
  const added = (c?.[`added${kind}`] ?? []).filter((x) => brandKey(x) !== k);
  const removed = (c?.[`removed${kind}`] ?? []).filter((x) => brandKey(x) !== k);
  return { ...c, [`added${kind}`]: added, [`removed${kind}`]: [...removed, name] };
}
