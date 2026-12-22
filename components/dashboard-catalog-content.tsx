"use client";

import {
  useState,
  useTransition,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import {
  RefreshCw,
  ArrowDownUp,
  Plus,
  GraduationCap,
  BookOpen,
  Eye,
  ChevronDown,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { BookCover } from "@/components/book-cover";
import { CollectionDetailContent } from "@/components/collection-detail";
import {
  ListFooter,
  ListSearch,
  ListSelect,
  ManagementHeader,
} from "@/components/management-list";
import { useCatalogBrowser } from "@/components/catalog-browser";
import {
  AddBookDialog,
  AddThesisDialog,
  DeleteCollectionDialog,
  EditCollectionDialog,
} from "@/components/catalog-crud-dialogs";
import { CatalogImportDialog } from "@/components/catalog-import-dialog";
import { ExportButton } from "@/components/export-button";
import { useRole } from "@/components/role-provider";
import { Button } from "@/components/ui/button";
import {
  previewThesisSyncFromGoogleSheets,
  syncExistingThesisPdfUrlsFromGoogleSheets,
  syncThesisFromGoogleSheets,
  type GoogleSheetThesisCandidate,
} from "@/app/dashboard/katalog/actions";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Book, Thesis } from "@/lib/types";
import { cn } from "@/lib/utils";

export function DashboardCatalogContent({
  books,
  theses,
}: {
  books: Book[];
  theses: Thesis[];
}) {
  const { role } = useRole();
  const canEdit = role === "admin" || role === "petugas";
  const catalog = useCatalogBrowser({ books, theses });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const {
    collectionType,
    query,
    sort,
    yearFilter,
    subjectFilter,
    locationAdvisorFilter,
    safePage,
    pageSize,
    filteredItems,
  } = catalog;
  const filterCount = [yearFilter, subjectFilter, locationAdvisorFilter].filter(
    (value) => value !== "all",
  ).length;
  const tabs = [
    ["all", "Semua", books.length + theses.length],
    ["books", "Buku", books.length],
    ["theses", "Skripsi", theses.length],
  ] as const;

  function clearFilters() {
    catalog.setSubjectFilter("all");
    catalog.setYearFilter("all");
    catalog.setLocationAdvisorFilter("all");
    catalog.setPage(1);
  }

  return (
    <div className="space-y-6">
      <DashboardCatalogActions />
      <section className="management-list" aria-label="Daftar koleksi">
        <div role="group" aria-label="Jenis koleksi" className="catalog-types">
          {tabs.map(([key, label, count]) => (
            <button
              type="button"
              key={key}
              aria-pressed={collectionType === key}
              onClick={() => {
                if (key === collectionType) return;
                catalog.setCollectionType(key);
                clearFilters();
              }}
            >
              {label}
              {key === "books" && (
                <span className="hidden sm:inline"> &amp; e-book</span>
              )}
              <span className="ml-1.5 text-xs font-medium tabular-nums">
                {count}
              </span>
            </button>
          ))}
        </div>
        <div className="list-tools">
          <ListSearch
            placeholder="Cari judul, penulis, atau topik"
            value={query}
            onChange={catalog.setQuery}
          />
          <ListSelect<typeof sort>
            label="Urutkan koleksi"
            value={sort}
            onChange={(value) => {
              catalog.setSort(value);
              catalog.setPage(1);
            }}
          >
            <option value="newest">Terbaru</option>
            <option value="oldest">Terlama</option>
            <option value="title">Judul A–Z</option>
          </ListSelect>
          <button
            type="button"
            className="filter-toggle"
            aria-expanded={filtersOpen}
            aria-controls="catalog-filters"
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontal className="size-4" />
            Filter{filterCount ? ` (${filterCount})` : ""}
          </button>
        </div>
        <div id="catalog-filters" hidden={!filtersOpen}>
          <div className="grid gap-3 px-3.5 pb-4 sm:flex sm:px-5 sm:[&>label]:flex-1">
            {collectionType !== "theses" && (
              <ListSelect
                label="Kategori atau topik"
                value={subjectFilter}
                onChange={(v) => {
                  catalog.setSubjectFilter(v);
                  catalog.setPage(1);
                }}
              >
                <option value="all">
                  {collectionType === "books"
                    ? "Semua mata kuliah"
                    : "Semua kategori dan topik"}
                </option>
                {catalog.subjectOptions.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </ListSelect>
            )}
            {collectionType !== "books" && (
              <ListSelect
                label="Tahun"
                value={yearFilter}
                onChange={(v) => {
                  catalog.setYearFilter(v);
                  catalog.setPage(1);
                }}
              >
                <option value="all">Semua tahun</option>
                {catalog.yearOptions.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </ListSelect>
            )}
            {collectionType === "theses" && (
              <ListSelect
                label="Pembimbing"
                value={locationAdvisorFilter}
                onChange={(v) => {
                  catalog.setLocationAdvisorFilter(v);
                  catalog.setPage(1);
                }}
              >
                <option value="all">Semua pembimbing</option>
                {catalog.locationAdvisorOptions.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </ListSelect>
            )}
            <button
              type="button"
              className="h-10 px-2 text-sm font-semibold text-[#741e40] hover:underline disabled:opacity-50"
              disabled={!filterCount}
              onClick={clearFilters}
            >
              Hapus filter
            </button>
          </div>
        </div>
        <div aria-busy={catalog.isLoading}>
          {catalog.paginatedItems.length ? (
            <table className="catalog-table" aria-label="Koleksi">
              <thead>
                <tr>
                  <th scope="col">Judul dan penulis</th>
                  <th scope="col" className="w-[13%]">
                    Jenis
                  </th>
                  <th scope="col" className="w-[10%]">
                    Tahun
                  </th>
                  <th scope="col" className="w-[23%]">
                    Keterangan
                  </th>
                  <th
                    scope="col"
                    className={cn("text-right", canEdit ? "w-40" : "w-20")}
                  >
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {catalog.paginatedItems.map((item) => (
                  <CatalogEntry
                    key={item.type + item.id}
                    item={item}
                    canEdit={canEdit}
                    canDelete={role === "admin"}
                  />
                ))}
              </tbody>
            </table>
          ) : (
            <p
              role="status"
              className="border-t p-8 text-center text-slate-600"
            >
              {catalog.isLoading
                ? "Mencari…"
                : "Koleksi tidak ditemukan. Coba ubah pencarian atau filter."}
            </p>
          )}
        </div>
        <ListFooter
          count={filteredItems.length}
          page={safePage}
          pageSize={pageSize}
          onPage={catalog.setPage}
          onSize={(size) => {
            catalog.setPageSize(size);
            catalog.setPage(1);
          }}
        />
      </section>
    </div>
  );
}

function CatalogEntry({
  item,
  canEdit,
  canDelete,
}: {
  item: Book | Thesis;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const book = item.type === "book";
  const digital = book && (item.isEbook || !!item.pdfUrl);
  const Icon = book ? BookOpen : GraduationCap;
  return (
    <tr>
      <td>
        <div className="flex items-center gap-3">
          {item.coverUrl ? (
            <BookCover
              title={item.title}
              coverUrl={item.coverUrl}
              size="sm"
              className="collection-thumb h-12 w-9 rounded-sm shadow-none"
            />
          ) : (
            <span
              aria-hidden="true"
              className={cn(
                "collection-thumb grid h-12 w-9 shrink-0 place-items-center rounded-sm",
                book
                  ? "bg-[#f6ebef] text-[#802346]"
                  : "bg-[#eaf0f5] text-[#465d78]",
              )}
            >
              <Icon className="size-5" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-sm font-bold leading-5">{item.title}</h2>
            <p className="mt-1 text-xs text-slate-600">
              {book ? item.author : item.studentName}
            </p>
          </div>
        </div>
      </td>
      <td>{digital ? "E-book" : book ? "Buku" : "Skripsi"}</td>
      <td>{item.year || "—"}</td>
      <td className="text-xs text-slate-600">
        {book ? (
          <>
            <p>{item.category || "—"}</p>
            {!digital && (
              <p className="mt-1">
                {item.rackLocation && `${item.rackLocation} · `}
                {item.available}/{item.stock} tersedia
              </p>
            )}
          </>
        ) : (
          <>
            <p className="font-semibold">Pembimbing</p>
            {[item.supervisor1, item.supervisor2].filter(Boolean).join(" & ") ||
              "—"}
          </>
        )}
      </td>
      <td>
        <div className="row-actions">
          <Dialog>
            <DialogTrigger asChild>
              <button
                type="button"
                className="grid place-items-center"
                title={digital ? "Baca e-book" : "Lihat detail"}
                aria-label={`Lihat detail ${item.title}`}
              >
                <Eye />
              </button>
            </DialogTrigger>
            <CollectionDetailContent item={item} />
          </Dialog>
          {canEdit && <EditCollectionDialog item={item} />}
          {canDelete && <DeleteCollectionDialog item={item} />}
        </div>
      </td>
    </tr>
  );
}

function ActionGroup({
  label,
  icon: Icon,
  primary,
  children,
}: {
  label: string;
  icon: LucideIcon;
  primary?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function dismiss(event: PointerEvent | FocusEvent) {
      const details = ref.current;
      if (
        details?.open &&
        event.target instanceof Node &&
        !details.contains(event.target) &&
        !document.querySelector('[role="dialog"]')
      ) {
        details.open = false;
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  return (
    <details
      ref={ref}
      name="catalog-actions"
      onKeyDown={(e) => {
        if (e.key === "Escape" && e.currentTarget.contains(e.target as Node)) {
          e.currentTarget.open = false;
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary className={primary ? "primary-action" : undefined}>
        <Icon className="size-4" />
        {label}
        <ChevronDown className="size-3.5" />
      </summary>
      <div className="management-options">{children}</div>
    </details>
  );
}

export function DashboardCatalogActions() {
  const { role, canAccess } = useRole();
  const canExport = canAccess(role, "export_data");
  const canEdit = role === "admin" || role === "petugas";
  return (
    <ManagementHeader
      title="Katalog koleksi"
      description={
        canEdit
          ? "Kelola buku, e-book, dan skripsi Ruang Baca."
          : "Telusuri buku, e-book, dan skripsi Ruang Baca."
      }
    >
      {role === "admin" && (
        <ActionGroup label="Sinkronisasi" icon={RefreshCw}>
          <SyncGoogleSheetButton />
          <UpdateThesisPdfLinksButton />
        </ActionGroup>
      )}
      {(canEdit || canExport) && (
        <ActionGroup
          label={
            canEdit && canExport
              ? "Impor & ekspor"
              : canEdit
                ? "Impor"
                : "Ekspor"
          }
          icon={ArrowDownUp}
        >
          {canEdit && (
            <>
              <CatalogImportDialog
                importType="book"
                triggerLabel="Impor buku"
              />
              <CatalogImportDialog
                importType="thesis"
                triggerLabel="Impor skripsi"
              />
            </>
          )}
          {canExport && (
            <>
              <ExportButton type="book" label="Ekspor buku" />
              <ExportButton type="thesis" label="Ekspor skripsi" />
            </>
          )}
        </ActionGroup>
      )}
      {canEdit && (
        <ActionGroup label="Tambah koleksi" primary icon={Plus}>
          <AddBookDialog
            trigger={
              <Button>
                <BookOpen />
                Tambah buku
              </Button>
            }
          />
          <AddThesisDialog
            trigger={
              <Button>
                <GraduationCap />
                Tambah skripsi
              </Button>
            }
          />
        </ActionGroup>
      )}
    </ManagementHeader>
  );
}

function UpdateThesisPdfLinksButton() {
  const [isPending, startTransition] = useTransition();

  const handleUpdate = () => {
    startTransition(async () => {
      const result = await syncExistingThesisPdfUrlsFromGoogleSheets();
      if (!result.ok) {
        toast.error("Update Link Gagal", {
          description: result.message,
        });
        return;
      }

      toast.success("Link PDF Diperbarui", {
        description:
          result.skipped && result.skipped > 0
            ? `${result.message} ${result.skipped} data dilewati karena belum cocok atau belum ada link publik.`
            : result.message,
      });
    });
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"

      onClick={handleUpdate}
      disabled={isPending}
    >
      <RefreshCw className={cn("size-4", isPending && "animate-spin")} />
      {isPending ? "Memperbarui..." : "Perbarui tautan PDF (R2 / Drive)"}
    </Button>
  );
}

function SyncGoogleSheetButton() {
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [candidates, setCandidates] = useState<GoogleSheetThesisCandidate[]>(
    [],
  );

  const handlePreview = () => {
    startTransition(async () => {
      const result = await previewThesisSyncFromGoogleSheets();
      if (!result.ok) {
        toast.error("Sinkronisasi Gagal", {
          description: result.message,
        });
        return;
      }

      if (!result.candidates?.length) {
        setCandidates([]);
        setOpen(false);
        toast.info("Tidak ada data baru", {
          description: result.message,
        });
        return;
      }

      setCandidates(result.candidates);
      setOpen(true);
    });
  };

  const handleConfirm = () => {
    startTransition(async () => {
      const result = await syncThesisFromGoogleSheets(
        candidates.map((candidate) => candidate.key),
      );
      if (!result.ok) {
        toast.error("Sinkronisasi Gagal", {
          description: result.message,
        });
        return;
      }

      toast.success("Sinkronisasi Selesai", {
        description: result.message,
      });
      setOpen(false);
      setCandidates([]);
    });
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"

        onClick={handlePreview}
        disabled={isPending}
      >
        <RefreshCw className={cn("size-4", isPending && "animate-spin")} />
        {isPending ? "Mengecek data..." : "Ambil data skripsi"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle>Konfirmasi data skripsi baru</DialogTitle>
            <DialogDescription>
              {candidates.length} data baru terdeteksi dari Google Sheet
              berdasarkan nama dan NIM. Konfirmasi untuk memasukkannya ke
              katalog.
            </DialogDescription>
          </DialogHeader>

          <div className="max-h-80 space-y-2 overflow-auto rounded-2xl border border-amber-100 bg-amber-50/40 p-2">
            {candidates.map((candidate) => (
              <div
                key={candidate.key}
                className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200/70"
              >
                <p className="line-clamp-2 text-sm font-semibold text-slate-950">
                  {candidate.title}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {candidate.studentName} · NIM {candidate.studentNim} ·{" "}
                  {candidate.year}
                </p>
                <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                  Pembimbing: {candidate.supervisor1}; {candidate.supervisor2}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={isPending}
              >
                Batal
              </Button>
            </DialogClose>
            <Button
              type="button"
              className="rounded-xl"
              disabled={isPending}
              onClick={handleConfirm}
            >
              {isPending
                ? "Memasukkan..."
                : `Masukkan ${candidates.length} data`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
