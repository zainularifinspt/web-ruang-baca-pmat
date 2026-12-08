"use client";

import Link from "next/link";
import {
  useId,
  useMemo,
  useState,
  type ComponentType,
} from "react";
import {
  ArrowUpRight,
  BookOpen,
  BotMessageSquare,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Filter,
  LayoutGrid,
  LibraryBig,
  Loader2,
  MessageSquareHeart,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeading } from "@/components/admin-page-heading";
import { EmptyState } from "@/components/empty-state";
import { useRole } from "@/components/role-provider";
import { SectionCard } from "@/components/section-card";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ReviewCategory,
  ReviewFeedbackType,
  ReviewStatus,
  VisitorStatus,
  WebsiteReview,
} from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import {
  ALLOWED_REVIEW_STATUSES,
  buildPublicReviewSummary,
  REVIEW_CATEGORIES,
  REVIEW_CATEGORY_SHORT_LABELS,
  REVIEW_FEEDBACK_TYPE_LABELS,
  REVIEW_STATUS_LABELS,
} from "@/lib/website-reviews";

const CATEGORY_ICONS: Record<
  ReviewCategory,
  ComponentType<{ className?: string }>
> = {
  katalog: BookOpen,
  flipbook: FileText,
  chatbot: BotMessageSquare,
  tampilan: LayoutGrid,
  layanan: LibraryBig,
};

const CATEGORY_TONES: Record<ReviewCategory, string> = {
  katalog: "bg-rose-50 text-rose-800 border-rose-200/80",
  flipbook: "bg-purple-50 text-purple-800 border-purple-200/80",
  chatbot: "bg-teal-50 text-teal-800 border-teal-200/80",
  tampilan: "bg-amber-50 text-amber-900 border-amber-200/80",
  layanan: "bg-slate-100 text-slate-800 border-slate-200/90",
};

const STATUS_TONES: Record<ReviewStatus, string> = {
  baru: "bg-rose-50 text-rose-800 border-rose-200/80",
  ditinjau: "bg-amber-50 text-amber-900 border-amber-200/80",
  selesai: "bg-emerald-50 text-emerald-800 border-emerald-200/80",
};

const ROLE_TONES: Record<VisitorStatus, string> = {
  Mahasiswa: "bg-rose-50 text-rose-800",
  Dosen: "bg-purple-50 text-purple-800",
  Umum: "bg-amber-50 text-amber-900",
};

export function ReviewsManager({
  initialReviews,
}: {
  initialReviews: WebsiteReview[];
}) {
  const { role } = useRole();
  const canUpdateStatus = role === "admin" || role === "petugas";
  const isAdmin = role === "admin";

  const searchInputId = useId();
  const tableCaptionId = useId();

  const [reviews, setReviews] = useState<WebsiteReview[]>(initialReviews);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [deleteTarget, setDeleteTarget] = useState<WebsiteReview | null>(null);

  // Filters
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<ReviewFeedbackType | "semua">(
    "semua",
  );
  const [categoryFilter, setCategoryFilter] = useState<
    ReviewCategory | "semua"
  >("semua");
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | "semua">(
    "semua",
  );
  const [ratingFilter, setRatingFilter] = useState<
    "semua" | "5" | "4" | "3" | "low"
  >("semua");

  const summary = useMemo(
    () => buildPublicReviewSummary(reviews, 6),
    [reviews],
  );

  const counts = useMemo(() => {
    let pendingCount = 0;
    let publicCount = 0;
    let saranCount = 0;
    let ulasanCount = 0;

    for (const item of reviews) {
      if (item.status !== "selesai") pendingCount += 1;
      if (item.isPublic) publicCount += 1;
      if (item.feedbackType === "saran") saranCount += 1;
      else ulasanCount += 1;
    }

    return { pendingCount, publicCount, saranCount, ulasanCount };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reviews.filter((item) => {
      if (typeFilter !== "semua" && item.feedbackType !== typeFilter) {
        return false;
      }
      if (categoryFilter !== "semua" && item.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "semua" && item.status !== statusFilter) {
        return false;
      }
      if (ratingFilter === "5" && item.rating !== 5) return false;
      if (ratingFilter === "4" && item.rating !== 4) return false;
      if (ratingFilter === "3" && item.rating !== 3) return false;
      if (ratingFilter === "low" && item.rating > 2) return false;

      if (q) {
        const haystack =
          `${item.reviewerName} ${item.visitorRole} ${item.comment} ${REVIEW_CATEGORY_SHORT_LABELS[item.category]}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [
    reviews,
    query,
    typeFilter,
    categoryFilter,
    statusFilter,
    ratingFilter,
  ]);

  async function refreshReviews() {
    setRefreshing(true);
    try {
      const response = await fetch("/api/reviews?scope=admin", {
        cache: "no-store",
      });
      const data = (await response.json()) as {
        reviews?: WebsiteReview[];
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.reviews)) {
        throw new Error(data.error || "Gagal memuat data ulasan terbaru.");
      }
      setReviews(data.reviews);
      toast.success("Daftar ulasan dan saran telah diperbarui.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal memperbarui data ulasan.",
      );
    } finally {
      setRefreshing(false);
    }
  }

  async function patchReview(
    id: string,
    patch: { isPublic?: boolean; status?: ReviewStatus },
  ) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/reviews/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await response.json()) as {
        review?: WebsiteReview;
        error?: string;
      };
      if (!response.ok || !data.review) {
        throw new Error(data.error || "Perubahan belum dapat disimpan.");
      }
      setReviews((prev) =>
        prev.map((item) => (item.id === id ? data.review! : item)),
      );
      if (typeof patch.isPublic === "boolean") {
        toast.success(
          patch.isPublic
            ? "Ulasan ditampilkan pada seksi publik halaman utama."
            : "Ulasan disembunyikan dari halaman utama.",
        );
      } else if (patch.status) {
        toast.success(
          `Status masukan diubah menjadi "${REVIEW_STATUS_LABELS[patch.status]}".`,
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menyimpan pembaruan.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setBusyId(targetId);
    try {
      const response = await fetch(
        `/api/reviews/${encodeURIComponent(targetId)}`,
        { method: "DELETE" },
      );
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Gagal menghapus masukan.");
      }
      setReviews((prev) => prev.filter((item) => item.id !== targetId));
      setDeleteTarget(null);
      toast.success("Ulasan berhasil dihapus.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus ulasan.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function exportToCsv() {
    if (!filteredReviews.length) return;
    const headers = [
      "Waktu",
      "Nama Pengunjung",
      "Status Pengunjung",
      "Rating (1-5)",
      "Jenis Masukan",
      "Bagian Web",
      "Status Tindak Lanjut",
      "Tampil di Beranda",
      "Isi Ulasan / Saran",
    ];
    const escapeCell = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;

    const rows = filteredReviews.map((item) =>
      [
        formatDate(item.createdAt),
        item.reviewerName,
        item.visitorRole,
        item.rating,
        REVIEW_FEEDBACK_TYPE_LABELS[item.feedbackType],
        REVIEW_CATEGORY_SHORT_LABELS[item.category],
        REVIEW_STATUS_LABELS[item.status],
        item.isPublic ? "Publik" : "Privat Admin",
        item.comment.replace(/\s+/g, " "),
      ]
        .map(escapeCell)
        .join(","),
    );

    const csvContent = `\uFEFF${headers.map(escapeCell).join(",")}\n${rows.join("\n")}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ulasan-dan-saran-ruang-baca-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const formattedAverage =
    summary.totalCount > 0
      ? `${summary.averageRating.toLocaleString("id-ID", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })} / 5`
      : "—";

  return (
    <div className="space-y-6">
      <AdminPageHeading
        title="Ulasan & saran pengunjung"
        description="Pantau penilaian bintang, evaluasi masukan perbaikan fitur web, dan kurasi ulasan terpilih yang tampil di halaman utama."
      >
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link href="/#ulasan" className="admin-hero-button">
            Lihat seksi ulasan publik <ArrowUpRight className="size-4" />
          </Link>
        </div>
      </AdminPageHeading>

      {/* 4 Category Metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard
          icon={Star}
          label="Rata-rata rating"
          value={formattedAverage}
          trend={
            summary.totalCount > 0
              ? `Dari ${summary.totalCount.toLocaleString("id-ID")} penilaian`
              : "Belum ada penilaian"
          }
          tone="amber"
        />
        <StatCard
          icon={MessageSquareHeart}
          label="Total masukan"
          value={reviews.length}
          trend={`${counts.ulasanCount.toLocaleString("id-ID")} ulasan · ${counts.saranCount.toLocaleString("id-ID")} saran`}
          tone="emerald"
        />
        <StatCard
          icon={ClipboardList}
          label="Perlu tindak lanjut"
          value={counts.pendingCount}
          trend="Status baru & sedang ditinjau"
          tone="blue"
        />
        <StatCard
          icon={Eye}
          label="Tampil di beranda"
          value={counts.publicCount}
          trend="Ulasan terpilih publik"
          tone="slate"
        />
      </div>

      {/* Analytics Row: Star Distribution & Topic Focus */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <SectionCard
          title="Distribusi penilaian bintang"
          description="Sebaran tingkat kepuasan pengunjung dari bintang 5 hingga 1."
        >
          <div className="space-y-3">
            {([5, 4, 3, 2, 1] as const).map((starLevel) => {
              const count = summary.distribution[starLevel] ?? 0;
              const percent =
                summary.totalCount > 0
                  ? Math.round((count / summary.totalCount) * 100)
                  : 0;
              return (
                <div
                  key={starLevel}
                  className="grid grid-cols-[54px_minmax(0,1fr)_82px] items-center gap-3 text-xs"
                >
                  <span className="inline-flex items-center gap-1 font-bold text-slate-700 tabular-nums">
                    <span>{starLevel}</span>
                    <Star
                      className="size-3.5 fill-amber-400 text-amber-500"
                      aria-hidden="true"
                    />
                  </span>
                  <div
                    className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-600 transition-all duration-300"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <span className="text-right font-semibold text-slate-600 tabular-nums">
                    {count.toLocaleString("id-ID")} ({percent}%)
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-xs">
            <div className="rounded-xl bg-rose-50/70 px-3.5 py-2.5">
              <span className="block font-semibold text-rose-900">
                Ulasan Pengalaman
              </span>
              <strong className="mt-0.5 block text-lg font-extrabold text-rose-950 tabular-nums">
                {counts.ulasanCount.toLocaleString("id-ID")}
              </strong>
            </div>
            <div className="rounded-xl bg-purple-50/70 px-3.5 py-2.5">
              <span className="block font-semibold text-purple-900">
                Saran &amp; Perbaikan
              </span>
              <strong className="mt-0.5 block text-lg font-extrabold text-purple-950 tabular-nums">
                {counts.saranCount.toLocaleString("id-ID")}
              </strong>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="Sebaran topik bagian web"
          description="Area fitur yang paling sering diulas atau diberi saran perbaikan."
        >
          <div className="space-y-3">
            {REVIEW_CATEGORIES.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.value];
              const count = summary.categoryCounts[cat.value] ?? 0;
              const percent =
                summary.totalCount > 0
                  ? Math.round((count / summary.totalCount) * 100)
                  : 0;
              return (
                <div
                  key={cat.value}
                  className="flex items-center gap-3 rounded-xl bg-slate-50/80 px-3 py-2.5 text-xs"
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg border",
                      CATEGORY_TONES[cat.value],
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-slate-800">
                      {cat.label}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {cat.description}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <span className="block font-extrabold text-slate-900">
                      {count.toLocaleString("id-ID")}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {percent}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      </div>

      {/* Main Feedback Management List */}
      <SectionCard
        title="Daftar ulasan & kotak saran"
        description={`Menampilkan ${filteredReviews.length.toLocaleString("id-ID")} dari ${reviews.length.toLocaleString("id-ID")} masukan pengunjung.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refreshReviews}
              disabled={refreshing}
              className="h-9 rounded-xl text-xs font-bold"
            >
              <RefreshCw
                className={cn("size-3.5", refreshing && "animate-spin")}
                aria-hidden="true"
              />
              <span>Segarkan</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportToCsv}
              disabled={!filteredReviews.length}
              className="h-9 rounded-xl text-xs font-bold"
            >
              <FileDown className="size-3.5" aria-hidden="true" />
              <span>Ekspor CSV</span>
            </Button>
          </div>
        }
      >
        {/* Filter Toolbar wrapped in <search> landmark */}
        <search aria-label="Filter daftar ulasan dan saran" className="mb-4">
          <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.5fr)_165px_175px_150px_150px]">
            <div className="relative sm:col-span-2 xl:col-span-1">
              <label htmlFor={searchInputId} className="sr-only">
                Cari nama pengunjung atau isi masukan
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                id={searchInputId}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama atau isi saran…"
                className="h-9 rounded-xl border-slate-200/90 bg-white pl-8 text-xs"
              />
            </div>

            <Select
              value={typeFilter}
              onValueChange={(val) =>
                setTypeFilter(val as ReviewFeedbackType | "semua")
              }
            >
              <SelectTrigger
                aria-label="Filter jenis masukan"
                className="h-9 rounded-xl border-slate-200/90 bg-white text-xs"
              >
                <Filter
                  className="size-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <SelectValue placeholder="Semua jenis" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua jenis</SelectItem>
                <SelectItem value="ulasan">Ulasan Pengalaman</SelectItem>
                <SelectItem value="saran">Saran &amp; Perbaikan</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={categoryFilter}
              onValueChange={(val) =>
                setCategoryFilter(val as ReviewCategory | "semua")
              }
            >
              <SelectTrigger
                aria-label="Filter bagian web"
                className="h-9 rounded-xl border-slate-200/90 bg-white text-xs"
              >
                <SelectValue placeholder="Semua bagian" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua bagian web</SelectItem>
                {REVIEW_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.shortLabel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(val) =>
                setStatusFilter(val as ReviewStatus | "semua")
              }
            >
              <SelectTrigger
                aria-label="Filter status tindak lanjut"
                className="h-9 rounded-xl border-slate-200/90 bg-white text-xs"
              >
                <SelectValue placeholder="Semua status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua status</SelectItem>
                <SelectItem value="baru">Baru</SelectItem>
                <SelectItem value="ditinjau">Ditinjau</SelectItem>
                <SelectItem value="selesai">Selesai</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={ratingFilter}
              onValueChange={(val) =>
                setRatingFilter(
                  val as "semua" | "5" | "4" | "3" | "low",
                )
              }
            >
              <SelectTrigger
                aria-label="Filter penilaian bintang"
                className="h-9 rounded-xl border-slate-200/90 bg-white text-xs"
              >
                <SelectValue placeholder="Semua rating" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua bintang</SelectItem>
                <SelectItem value="5">5 Bintang</SelectItem>
                <SelectItem value="4">4 Bintang</SelectItem>
                <SelectItem value="3">3 Bintang</SelectItem>
                <SelectItem value="low">1–2 Bintang</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </search>

        {filteredReviews.length === 0 ? (
          <EmptyState
            title={
              reviews.length === 0
                ? "Belum ada ulasan atau saran masuk"
                : "Tidak ada masukan yang cocok dengan filter"
            }
            description={
              reviews.length === 0
                ? "Saat pengunjung mengirim penilaian bintang atau saran perbaikan di halaman utama, seluruh datanya otomatis muncul di sini."
                : "Coba ubah kata kunci pencarian atau pilih kategori dan status lainnya."
            }
          />
        ) : (
          <>
            {/* Desktop Responsive Semantic Table */}
            <div
              role="region"
              aria-labelledby={tableCaptionId}
              tabIndex={0}
              className="hidden overflow-x-auto rounded-2xl border border-slate-200/80 bg-white md:block"
            >
              <table className="w-full min-w-[880px] border-collapse text-left">
                <caption id={tableCaptionId} className="sr-only">
                  Tabel ulasan, penilaian bintang, dan saran perbaikan pengunjung
                </caption>
                <thead className="sticky top-0 z-10 border-b border-slate-200/80 bg-slate-50/95">
                  <tr>
                    <th scope="col" className="py-3 font-bold uppercase">
                      Pengunjung
                    </th>
                    <th scope="col" className="py-3 font-bold uppercase">
                      Penilaian &amp; Topik
                    </th>
                    <th scope="col" className="py-3 font-bold uppercase">
                      Isi Ulasan / Saran Perbaikan
                    </th>
                    <th scope="col" className="py-3 font-bold uppercase">
                      Visibilitas Beranda
                    </th>
                    <th scope="col" className="py-3 font-bold uppercase">
                      Tindak Lanjut
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReviews.map((item) => {
                    const isBusy = busyId === item.id;
                    const expanded = Boolean(expandedIds[item.id]);
                    const isLong = item.comment.length > 210;
                    const displayedComment =
                      isLong && !expanded
                        ? `${item.comment.slice(0, 210).trim()}…`
                        : item.comment;

                    return (
                      <tr
                        key={item.id}
                        className="align-top transition-colors hover:bg-rose-50/25"
                      >
                        <th scope="row" className="py-3.5 font-normal">
                          <div className="flex items-start gap-2.5">
                            <span
                              className="admin-person-avatar"
                              aria-hidden="true"
                            >
                              {item.reviewerName
                                .split(" ")
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((s) => s[0]?.toUpperCase() ?? "")
                                .join("") || "PA"}
                            </span>
                            <div className="min-w-0">
                              <p className="max-w-40 truncate text-xs font-bold text-slate-900">
                                {item.reviewerName}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cn(
                                    "rounded-md px-1.5 py-0.5 text-xs font-bold",
                                    ROLE_TONES[item.visitorRole] ??
                                      ROLE_TONES.Umum,
                                  )}
                                >
                                  {item.visitorRole}
                                </span>
                              </div>
                              <p className="mt-1 text-xs text-slate-500">
                                {formatDate(item.createdAt)}
                              </p>
                            </div>
                          </div>
                        </th>

                        <td className="py-3.5">
                          <div className="space-y-1.5">
                            <div className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-950 border border-amber-200/80">
                              <Star
                                className="size-3.5 fill-amber-400 text-amber-500"
                                aria-hidden="true"
                              />
                              <span>{item.rating}/5</span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <span
                                className={cn(
                                  "rounded-md border px-2 py-0.5 text-xs font-bold",
                                  item.feedbackType === "saran"
                                    ? "bg-purple-50 text-purple-800 border-purple-200/80"
                                    : "bg-rose-50 text-rose-800 border-rose-200/80",
                                )}
                              >
                                {item.feedbackType === "saran"
                                  ? "Saran Perbaikan"
                                  : "Ulasan"}
                              </span>
                              <span
                                className={cn(
                                  "rounded-md border px-2 py-0.5 text-xs font-bold",
                                  CATEGORY_TONES[item.category],
                                )}
                              >
                                {REVIEW_CATEGORY_SHORT_LABELS[item.category]}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="max-w-md py-3.5">
                          <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
                            {displayedComment}
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedIds((prev) => ({
                                  ...prev,
                                  [item.id]: !expanded,
                                }))
                              }
                              className="mt-1 text-xs font-bold text-rose-800 underline underline-offset-2 hover:text-red-900 cursor-pointer"
                            >
                              {expanded
                                ? "Ringkas teks"
                                : "Baca selengkapnya"}
                            </button>
                          )}
                        </td>

                        <td className="py-3.5">
                          {isAdmin ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-pressed={item.isPublic}
                              onClick={() =>
                                patchReview(item.id, {
                                  isPublic: !item.isPublic,
                                })
                              }
                              className={cn(
                                "inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors disabled:opacity-60",
                                item.isPublic
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                                  : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200/70",
                              )}
                            >
                              {item.isPublic ? (
                                <>
                                  <Eye
                                    className="size-3.5 text-emerald-700"
                                    aria-hidden="true"
                                  />
                                  <span>Tampil Publik</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff
                                    className="size-3.5 text-slate-500"
                                    aria-hidden="true"
                                  />
                                  <span>Privat Admin</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold",
                                item.isPublic
                                  ? "bg-emerald-50 text-emerald-800"
                                  : "bg-slate-100 text-slate-600",
                              )}
                            >
                              {item.isPublic ? "Tampil Publik" : "Privat Admin"}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5">
                          <div className="flex items-center gap-2">
                            {canUpdateStatus ? (
                              <Select
                                value={item.status}
                                disabled={isBusy}
                                onValueChange={(nextStatus) =>
                                  patchReview(item.id, {
                                    status: nextStatus as ReviewStatus,
                                  })
                                }
                              >
                                <SelectTrigger
                                  aria-label={`Ubah status masukan dari ${item.reviewerName}`}
                                  className={cn(
                                    "h-8 w-28 rounded-xl border text-xs font-bold",
                                    STATUS_TONES[item.status],
                                  )}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {ALLOWED_REVIEW_STATUSES.map((st) => (
                                    <SelectItem key={st} value={st}>
                                      {REVIEW_STATUS_LABELS[st]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <span
                                className={cn(
                                  "rounded-lg border px-2 py-1 text-xs font-bold",
                                  STATUS_TONES[item.status],
                                )}
                              >
                                {REVIEW_STATUS_LABELS[item.status]}
                              </span>
                            )}

                            {isAdmin && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setDeleteTarget(item)}
                                aria-label={`Hapus masukan dari ${item.reviewerName}`}
                                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border border-rose-200/70 bg-white text-rose-800 transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-900 disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2
                                    className="size-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Trash2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Responsive Stacked Cards */}
            <div className="space-y-3 md:hidden">
              {filteredReviews.map((item) => {
                const isBusy = busyId === item.id;
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-xs font-extrabold text-slate-900">
                            {item.reviewerName}
                          </p>
                          <span
                            className={cn(
                              "rounded-md px-1.5 py-0.5 text-xs font-bold",
                              ROLE_TONES[item.visitorRole] ?? ROLE_TONES.Umum,
                            )}
                          >
                            {item.visitorRole}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDate(item.createdAt)}
                        </p>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-950 border border-amber-200/80">
                        <Star
                          className="size-3.5 fill-amber-400 text-amber-500"
                          aria-hidden="true"
                        />
                        {item.rating}/5
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <span
                        className={cn(
                          "rounded-md border px-2 py-0.5 text-xs font-bold",
                          item.feedbackType === "saran"
                            ? "bg-purple-50 text-purple-800 border-purple-200/80"
                            : "bg-rose-50 text-rose-800 border-rose-200/80",
                        )}
                      >
                        {item.feedbackType === "saran"
                          ? "Saran Perbaikan"
                          : "Ulasan"}
                      </span>
                      <span
                        className={cn(
                          "rounded-md border px-2 py-0.5 text-xs font-bold",
                          CATEGORY_TONES[item.category],
                        )}
                      >
                        {REVIEW_CATEGORY_SHORT_LABELS[item.category]}
                      </span>
                    </div>

                    <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                      {item.comment}
                    </p>

                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      {isAdmin ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-pressed={item.isPublic}
                          onClick={() =>
                            patchReview(item.id, { isPublic: !item.isPublic })
                          }
                          className={cn(
                            "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold",
                            item.isPublic
                              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                              : "border-slate-200 bg-slate-100 text-slate-700",
                          )}
                        >
                          {item.isPublic ? (
                            <>
                              <Sparkles
                                className="size-3.5 text-emerald-700"
                                aria-hidden="true"
                              />
                              <span>Tampil Publik</span>
                            </>
                          ) : (
                            <>
                              <EyeOff
                                className="size-3.5 text-slate-500"
                                aria-hidden="true"
                              />
                              <span>Privat Admin</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-slate-600">
                          {item.isPublic ? "Tampil Publik" : "Privat Admin"}
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        {canUpdateStatus ? (
                          <Select
                            value={item.status}
                            disabled={isBusy}
                            onValueChange={(nextStatus) =>
                              patchReview(item.id, {
                                status: nextStatus as ReviewStatus,
                              })
                            }
                          >
                            <SelectTrigger
                              aria-label={`Ubah status masukan dari ${item.reviewerName}`}
                              className={cn(
                                "h-9 w-28 rounded-xl border text-xs font-bold",
                                STATUS_TONES[item.status],
                              )}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ALLOWED_REVIEW_STATUSES.map((st) => (
                                <SelectItem key={st} value={st}>
                                  {REVIEW_STATUS_LABELS[st]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-bold",
                              STATUS_TONES[item.status],
                            )}
                          >
                            {item.status === "selesai" ? (
                              <CheckCircle2
                                className="size-3"
                                aria-hidden="true"
                              />
                            ) : (
                              <Clock3 className="size-3" aria-hidden="true" />
                            )}
                            {REVIEW_STATUS_LABELS[item.status]}
                          </span>
                        )}

                        {isAdmin && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Hapus masukan dari ${item.reviewerName}`}
                            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-xl border border-rose-200/70 bg-white text-rose-800 hover:border-red-300 hover:bg-red-50 hover:text-red-900"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </SectionCard>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle>Hapus masukan pengunjung?</DialogTitle>
            <DialogDescription>
              Masukan dari{" "}
              <strong className="font-semibold text-slate-900">
                {deleteTarget?.reviewerName}
              </strong>{" "}
              akan dihapus secara permanen dari daftar ulasan dan kotak saran.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button type="button" variant="outline" className="rounded-xl">
                Batal
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={Boolean(busyId)}
              onClick={confirmDelete}
              className="rounded-xl bg-red-700 text-white hover:bg-red-800"
            >
              {busyId ? (
                <>
                  <Loader2
                    className="size-4 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Menghapus…</span>
                </>
              ) : (
                <span>Ya, Hapus Masukan</span>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
