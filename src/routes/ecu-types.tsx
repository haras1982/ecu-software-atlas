import { createFileRoute } from "@tanstack/react-router";
import { Car, ChevronLeft, Cpu, Factory, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { CatalogManager } from "@/components/ecu/CatalogManager";
import { useState } from "react";
import { toast } from "sonner";
import { useEcu } from "@/lib/ecu/store";
import {
  brandKey,
  brandOptions,
  groupEcuTypes,
  NO_BRAND,
  type EcuTypeBrandGroup,
} from "@/lib/ecu/libraryGroups";
import { Btn, Card, Modal, Mono, PageHeader } from "@/components/ecu/ui";
import { ConfirmModal, EcuForm, SoftwareForm } from "@/components/ecu/forms";
import { formatSize } from "@/services/ecuProcessingEngine";
import type { EcuType } from "@/services/ecuTypes";

export const Route = createFileRoute("/ecu-types")({
  validateSearch: (s: Record<string, unknown>): { open?: string | undefined } => ({
    open: typeof s["open"] === "string" ? (s["open"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "إدارة أنواع ECU — ECU Master Lab" },
      { name: "description", content: "إضافة وتعديل أنواع وحدات التحكم ECU ومواصفاتها." },
      { property: "og:title", content: "إدارة أنواع ECU — ECU Master Lab" },
      {
        property: "og:description",
        content: "أنواع وحدات التحكم والمعالجات وأحجام الملفات القياسية.",
      },
    ],
  }),
  component: EcuTypesPage,
});

function EcuTypesPage() {
  const { ecuTypes, software, profiles, deleteEcu, catalog, removeBrand } = useEcu();
  const [openBrand, setOpenBrand] = useState<string | null>(null);
  const [openMfr, setOpenMfr] = useState<string | null>(null);
  const [delBrand, setDelBrand] = useState<string | null>(null);
  const [manage, setManage] = useState(false);
  const { open } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [form, setForm] = useState<{
    ecu?: EcuType;
    defaults?: { brand?: string | undefined; manufacturer?: string | undefined };
  } | null>(null);
  const [del, setDel] = useState<EcuType | null>(null);
  const [addSw, setAddSw] = useState<string | null>(null);
  const drawer = ecuTypes.find((e) => e.id === open);
  const linked = drawer ? software.filter((s) => s.ecuTypeId === drawer.id) : [];
  const groups = groupEcuTypes(ecuTypes, software);
  const known = new Set(groups.map((g) => brandKey(g.brand)));
  const emptyBrands = (catalog?.addedBrands ?? [])
    .filter((b) => brandOptions(catalog, ecuTypes, software).includes(b) && !known.has(brandKey(b)))
    .map((brand) => ({ brand, manufacturers: [] as EcuTypeBrandGroup["manufacturers"] }));
  const tree = [
    ...groups.filter((g) => g.brand !== NO_BRAND),
    ...emptyBrands,
    ...groups.filter((g) => g.brand === NO_BRAND),
  ];
  return (
    <>
      <PageHeader
        title="إدارة أنواع الكنترول ECU"
        sub="اضغط على الماركة لعرض الشركات المصنعة، ثم على الشركة لعرض أنواع الكنترول"
        actions={
          <div className="flex flex-wrap gap-2">
            <Btn variant="outline" onClick={() => setManage(true)}>
              <Tags className="h-4 w-4" />
              إدارة الماركات والشركات
            </Btn>
            <Btn onClick={() => setForm({})}>
              <Plus className="h-4 w-4" />
              إضافة نوع ECU
            </Btn>
          </div>
        }
      />
      <div className="space-y-3">
        {tree.map((g) => {
          const bk = g.brand || "__none";
          const bOpen = openBrand === bk;
          const count = new Set(g.manufacturers.flatMap((m) => m.ecus.map((e) => e.id))).size;
          return (
            <Card key={bk} className="overflow-hidden">
              <div className="flex items-center gap-2 p-4">
                <button
                  type="button"
                  aria-expanded={bOpen}
                  data-testid="brand-toggle"
                  onClick={() => {
                    setOpenBrand(bOpen ? null : bk);
                    setOpenMfr(null);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 text-start"
                >
                  <ChevronLeft
                    className={"h-5 w-5 shrink-0 transition " + (bOpen ? "-rotate-90" : "")}
                  />
                  <Car className="h-5 w-5 shrink-0 text-primary" />
                  <span className="truncate text-lg font-bold" dir="ltr">
                    {g.brand === NO_BRAND ? "بدون ماركة" : g.brand}
                  </span>
                  <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                    <Mono>{count}</Mono> كنترول
                  </span>
                </button>
                {g.brand !== NO_BRAND && (
                  <>
                    <Btn
                      variant="ghost"
                      className="px-2 py-1 text-xs"
                      onClick={() => setForm({ defaults: { brand: g.brand } })}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      شركة / كنترول
                    </Btn>
                    <Btn
                      variant="ghost"
                      className="px-2 py-1 text-xs text-destructive"
                      aria-label={`حذف الماركة ${g.brand}`}
                      onClick={() => setDelBrand(g.brand)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Btn>
                  </>
                )}
              </div>
              {bOpen && (
                <div className="space-y-2 border-t border-border bg-muted/30 p-4">
                  {g.manufacturers.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      لا توجد شركات أو كنترولات تحت هذه الماركة بعد. اضغط «شركة / كنترول» للإضافة.
                    </p>
                  )}
                  {g.manufacturers.map((m) => {
                    const mk = bk + "|" + m.manufacturer;
                    const mOpen = openMfr === mk;
                    return (
                      <div key={mk} className="rounded-lg border border-border bg-card">
                        <div className="flex items-center gap-2 p-3">
                          <button
                            type="button"
                            aria-expanded={mOpen}
                            data-testid="mfr-toggle"
                            onClick={() => setOpenMfr(mOpen ? null : mk)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-start"
                          >
                            <ChevronLeft
                              className={
                                "h-4 w-4 shrink-0 transition " + (mOpen ? "-rotate-90" : "")
                              }
                            />
                            <Factory className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span className="truncate font-semibold" dir="ltr">
                              {m.manufacturer}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              (<Mono>{m.ecus.length}</Mono>)
                            </span>
                          </button>
                          <Btn
                            variant="ghost"
                            className="px-2 py-1 text-xs"
                            onClick={() =>
                              setForm({
                                defaults: {
                                  brand: g.brand || undefined,
                                  manufacturer: m.manufacturer,
                                },
                              })
                            }
                          >
                            <Plus className="h-3.5 w-3.5" />
                            كنترول
                          </Btn>
                        </div>
                        {mOpen && (
                          <div className="grid gap-4 border-t border-border p-3 md:grid-cols-2 xl:grid-cols-3">
                            {m.ecus.map((e) => {
                              const n = software.filter((s) => s.ecuTypeId === e.id).length;
                              return (
                                <Card
                                  key={e.id}
                                  className="cursor-pointer p-5 transition hover:border-primary"
                                >
                                  <div onClick={() => navigate({ search: { open: e.id } })}>
                                    <div className="flex items-start justify-between">
                                      <div className="flex items-center gap-3">
                                        <div className="grid h-10 w-10 place-items-center rounded-lg bg-navy text-primary">
                                          <Cpu className="h-5 w-5" />
                                        </div>
                                        <div>
                                          <Mono className="text-lg font-bold">{e.code}</Mono>
                                          <div className="text-xs text-muted-foreground" dir="ltr">
                                            {e.manufacturer}
                                          </div>
                                        </div>
                                      </div>
                                      <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground">
                                        <Mono>{n}</Mono> سوفت وير
                                      </span>
                                    </div>
                                    <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                                      <div>
                                        <dt className="text-muted-foreground">MCU</dt>
                                        <dd>
                                          <Mono>{e.mcu || "—"}</Mono>
                                        </dd>
                                      </div>
                                      <div>
                                        <dt className="text-muted-foreground">الحجم القياسي</dt>
                                        <dd>
                                          <Mono>{formatSize(e.expectedSizeBytes)}</Mono>
                                        </dd>
                                      </div>
                                    </dl>
                                    {e.notes && (
                                      <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">
                                        {e.notes}
                                      </p>
                                    )}
                                  </div>
                                  <div className="mt-4 flex gap-2 border-t border-border pt-3">
                                    <Btn
                                      variant="ghost"
                                      className="px-2 py-1 text-xs"
                                      onClick={() => setForm({ ecu: e })}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      تعديل
                                    </Btn>
                                    <Btn
                                      variant="ghost"
                                      className="px-2 py-1 text-xs text-destructive"
                                      onClick={() =>
                                        n
                                          ? toast.error("لا يمكن حذف نوع مرتبط بسجلات Software")
                                          : profiles.some((p) => p.ecuTypeId === e.id)
                                            ? toast.error("لا يمكن حذف نوع مرتبط بقواعد معالجة")
                                            : setDel(e)
                                      }
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      حذف
                                    </Btn>
                                  </div>
                                </Card>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
      <Modal
        side
        open={!!drawer}
        onClose={() => navigate({ search: {} })}
        title={drawer ? `أرقام Software — ${drawer.code}` : ""}
      >
        {drawer && (
          <>
            <Btn className="mb-4" onClick={() => setAddSw(drawer.id)}>
              <Plus className="h-4 w-4" />
              إضافة Software تحت هذا النوع
            </Btn>
            {linked.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا توجد أرقام Software مسجلة.</p>
            ) : (
              <div className="space-y-2">
                {linked.map((s) => (
                  <div key={s.id} className="rounded-lg border border-border p-3">
                    <div className="flex justify-between">
                      <Mono className="font-bold">{s.softwareNumber}</Mono>
                      {s.modified ? (
                        <span className="rounded-full bg-success/12 px-2 text-xs font-semibold text-success">
                          {s.modified.tag}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">بدون ملف معدّل</span>
                      )}
                    </div>
                    {s.original && (
                      <div className="mt-1 text-xs text-muted-foreground">
                        <Mono>
                          {s.original.fileName} · {formatSize(s.original.sizeBytes)}
                        </Mono>
                      </div>
                    )}
                    {s.notes && <p className="mt-1 text-xs">{s.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Modal>
      {form && (
        <EcuForm open ecu={form.ecu} defaults={form.defaults} onClose={() => setForm(null)} />
      )}
      <CatalogManager open={manage} onClose={() => setManage(false)} withManufacturers />
      <ConfirmModal
        open={!!delBrand}
        onClose={() => setDelBrand(null)}
        onConfirm={() => {
          if (delBrand) {
            removeBrand(delBrand);
            toast.success(`تم حذف الماركة ${delBrand}`);
          }
        }}
        text={`حذف الماركة ${delBrand ?? ""}؟ ستُزال من أنواع الكنترول والسوفت وير المرتبطة دون حذفها.`}
      />
      {addSw && (
        <SoftwareForm open defaults={{ ecuTypeId: addSw }} onClose={() => setAddSw(null)} />
      )}
      <ConfirmModal
        open={!!del}
        onClose={() => setDel(null)}
        onConfirm={() => del && deleteEcu(del.id)}
        text={`حذف نوع ECU ${del?.code ?? ""}؟`}
      />
    </>
  );
}
