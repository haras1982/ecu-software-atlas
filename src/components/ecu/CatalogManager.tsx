import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useEcu } from "@/lib/ecu/store";
import {
  brandKey,
  brandOptions,
  manufacturerOptions,
  normalizeBrand,
} from "@/lib/ecu/libraryGroups";
import { Btn, Modal, inputCls } from "./ui";
import { ConfirmModal } from "./forms";

/** Add / delete vehicle brands and (optionally) ECU manufacturers in the pick lists. */
export function CatalogManager({
  open,
  onClose,
  withManufacturers,
}: {
  open: boolean;
  onClose(): void;
  withManufacturers?: boolean;
}) {
  const {
    catalog,
    ecuTypes,
    software,
    addBrand,
    removeBrand,
    addManufacturer,
    removeManufacturer,
  } = useEcu();
  const brands = brandOptions(catalog, ecuTypes, software);
  const mfrs = manufacturerOptions(catalog, ecuTypes);
  const [nb, setNb] = useState("");
  const [nm, setNm] = useState("");
  const [delBrand, setDelBrand] = useState<string | null>(null);
  const usage = (b: string) =>
    ecuTypes.filter((e) => e.brands?.some((x) => brandKey(x) === brandKey(b))).length +
    software.filter((s) => s.brand && brandKey(s.brand) === brandKey(b)).length;
  const doAddBrand = () => {
    const b = normalizeBrand(nb);
    if (!b) return;
    if (brands.some((x) => brandKey(x) === brandKey(b))) {
      toast.error("الماركة موجودة مسبقاً");
      return;
    }
    addBrand(b);
    setNb("");
    toast.success(`تمت إضافة الماركة ${b}`);
  };
  const doAddMfr = () => {
    const m = nm.replace(/\s+/g, " ").trim();
    if (!m) return;
    if (mfrs.some((x) => brandKey(x) === brandKey(m))) {
      toast.error("الشركة المصنعة موجودة مسبقاً");
      return;
    }
    addManufacturer(m);
    setNm("");
    toast.success(`تمت إضافة الشركة المصنعة ${m}`);
  };
  const doDelMfr = (m: string) => {
    const n = ecuTypes.filter((e) => brandKey(e.manufacturer) === brandKey(m)).length;
    if (n) {
      toast.error(`لا يمكن حذف ${m}: مرتبطة بـ ${n} نوع كنترول. احذف أو عدّل الأنواع أولاً`);
      return;
    }
    removeManufacturer(m);
    toast.success(`تم حذف ${m}`);
  };
  const Row = ({ name, onDel }: { name: string; onDel(): void }) => (
    <li className="flex items-center justify-between rounded-md border border-border px-3 py-1.5 text-sm">
      <span dir="ltr">{name}</span>
      <button
        type="button"
        aria-label={`حذف ${name}`}
        className="text-destructive hover:opacity-70"
        onClick={onDel}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
  const Adder = (p: {
    value: string;
    set(v: string): void;
    add(): void;
    ph: string;
    label: string;
  }) => (
    <div className="mb-3 flex gap-2">
      <input
        dir="ltr"
        className={inputCls}
        value={p.value}
        aria-label={p.label}
        placeholder={p.ph}
        onChange={(e) => p.set(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && p.add()}
      />
      <Btn onClick={p.add}>
        <Plus className="h-4 w-4" />
        إضافة
      </Btn>
    </div>
  );
  return (
    <Modal open={open} onClose={onClose} title="إدارة الماركات والشركات المصنعة" wide>
      <div className={withManufacturers ? "grid gap-6 sm:grid-cols-2" : ""}>
        <section>
          <h3 className="mb-2 font-bold">ماركات السيارات</h3>
          {Adder({
            value: nb,
            set: setNb,
            add: doAddBrand,
            ph: "مثل Toyota",
            label: "ماركة جديدة",
          })}
          <ul className="max-h-80 space-y-1.5 overflow-y-auto">
            {brands.map((b) => (
              <Row key={b} name={b} onDel={() => setDelBrand(b)} />
            ))}
          </ul>
        </section>
        {withManufacturers && (
          <section>
            <h3 className="mb-2 font-bold">الشركات المصنعة للكنترول</h3>
            {Adder({
              value: nm,
              set: setNm,
              add: doAddMfr,
              ph: "مثل Bosch",
              label: "شركة مصنعة جديدة",
            })}
            <ul className="max-h-80 space-y-1.5 overflow-y-auto">
              {mfrs.map((m) => (
                <Row key={m} name={m} onDel={() => doDelMfr(m)} />
              ))}
            </ul>
          </section>
        )}
      </div>
      <ConfirmModal
        open={!!delBrand}
        onClose={() => setDelBrand(null)}
        onConfirm={() => {
          if (delBrand) {
            removeBrand(delBrand);
            toast.success(`تم حذف الماركة ${delBrand}`);
          }
        }}
        text={
          delBrand
            ? `حذف الماركة ${delBrand}؟` +
              (usage(delBrand)
                ? ` ستُزال من ${usage(delBrand)} سجل (أنواع كنترول / سوفت وير) دون حذف السجلات نفسها.`
                : "")
            : ""
        }
      />
    </Modal>
  );
}
