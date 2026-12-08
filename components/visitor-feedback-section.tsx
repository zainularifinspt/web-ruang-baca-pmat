"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type FormEvent,
} from "react";
import {
  BookOpen,
  BotMessageSquare,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  LayoutGrid,
  LibraryBig,
  Loader2,
  Lock,
  MessageSquareHeart,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import type {
  PublicReviewItem,
  PublicReviewSummary,
  ReviewCategory,
  ReviewFeedbackType,
  VisitorStatus,
} from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";
import {
  ALLOWED_VISITOR_ROLES,
  REVIEW_CATEGORIES,
  REVIEW_CATEGORY_SHORT_LABELS,
  REVIEW_RATING_LABELS,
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

const ROLE_STYLES: Record<VisitorStatus, string> = {
  Mahasiswa: "bg-rose-50 text-rose-900 border-rose-200/80",
  Dosen: "bg-purple-50 text-purple-900 border-purple-200/80",
  Umum: "bg-amber-50 text-amber-900 border-amber-200/80",
};

export function VisitorFeedbackSection({
  initialSummary,
}: {
  initialSummary: PublicReviewSummary;
}) {
  const baseId = useId();
  const [summary, setSummary] = useState<PublicReviewSummary>(initialSummary);
  const [showAllFeatured, setShowAllFeatured] = useState(false);

  // Form state
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5 | 0>(0);
  const [hoverRating, setHoverRating] = useState<1 | 2 | 3 | 4 | 5 | 0>(0);
  const [feedbackType, setFeedbackType] =
    useState<ReviewFeedbackType>("ulasan");
  const [category, setCategory] = useState<ReviewCategory>("tampilan");
  const [visitorRole, setVisitorRole] = useState<VisitorStatus>("Mahasiswa");
  const [reviewerName, setReviewerName] = useState("");
  const [comment, setComment] = useState("");
  const [privateOnly, setPrivateOnly] = useState(false);
  const [honeypot, setHoneypot] = useState("");

  // Validation & submission state
  const [touchedComment, setTouchedComment] = useState(false);
  const [errors, setErrors] = useState<{ rating?: string; comment?: string }>(
    {},
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedState, setSubmittedState] = useState<{
    message: string;
    isPublic: boolean;
  } | null>(null);

  const starFirstInputRef = useRef<HTMLInputElement>(null);
  const commentRef = useRef<HTMLTextAreaElement>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);

  const activeRating = (hoverRating || rating) as 0 | 1 | 2 | 3 | 4 | 5;

  const visibleReviews = useMemo(() => {
    return showAllFeatured
      ? summary.featuredReviews
      : summary.featuredReviews.slice(0, 3);
  }, [showAllFeatured, summary.featuredReviews]);

  function validateCommentText(value: string): string | undefined {
    const trimmed = value.trim();
    if (trimmed.length < 10) {
      return "Tuliskan ulasan atau saran perbaikan minimal 10 karakter.";
    }
    return undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors: { rating?: string; comment?: string } = {};
    if (!rating) {
      nextErrors.rating = "Pilih bintang penilaian (1 sampai 5) terlebih dahulu.";
    }
    const commentErr = validateCommentText(comment);
    if (commentErr) {
      nextErrors.comment = commentErr;
    }

    if (nextErrors.rating || nextErrors.comment) {
      setErrors(nextErrors);
      setTouchedComment(true);
      if (nextErrors.rating) {
        starFirstInputRef.current?.focus();
      } else if (nextErrors.comment) {
        commentRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          feedbackType,
          category,
          visitorRole,
          reviewerName: reviewerName.trim(),
          comment: comment.trim(),
          privateOnly: feedbackType === "saran" ? true : privateOnly,
          website: honeypot,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        message?: string;
        isPublic?: boolean;
        summary?: PublicReviewSummary;
      };

      if (!response.ok) {
        throw new Error(
          data.error || "Masukan belum dapat dikirim. Silakan coba sesaat lagi.",
        );
      }

      if (data.summary) {
        setSummary(data.summary);
      }

      setSubmittedState({
        message:
          data.message ||
          "Terima kasih! Penilaian dan masukan Anda telah diterima.",
        isPublic: Boolean(data.isPublic),
      });
      toast.success("Terima kasih atas penilaian dan masukan Anda!");

      requestAnimationFrame(() => {
        successHeadingRef.current?.focus();
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Terjadi kendala jaringan saat mengirim masukan.";
      toast.error(msg);
      setErrors({ comment: msg });
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetForAnotherEntry() {
    setRating(0);
    setHoverRating(0);
    setComment("");
    setPrivateOnly(false);
    setTouchedComment(false);
    setErrors({});
    setSubmittedState(null);
  }

  const formattedAverage =
    summary.totalCount > 0
      ? summary.averageRating.toLocaleString("id-ID", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : "—";

  const formTitleId = `${baseId}-form-title`;
  const nameInputId = `${baseId}-name`;
  const nameHintId = `${baseId}-name-hint`;
  const commentInputId = `${baseId}-comment`;
  const commentHintId = `${baseId}-comment-hint`;
  const commentErrorId = `${baseId}-comment-error`;
  const ratingErrorId = `${baseId}-rating-error`;
  const privateCheckboxId = `${baseId}-private`;
  const honeypotId = `${baseId}-website`;

  return (
    <section
      id="ulasan"
      className="feedback-showcase relative mx-auto max-w-6xl scroll-mt-24 px-4 pb-20 pt-6 sm:px-6 z-10"
    >
      {/* Section Heading */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-black tracking-[-0.03em] text-slate-900 sm:text-3xl text-balance">
            Penilaian &amp; Masukan Pengunjung
          </h2>
          <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-slate-600">
            Bagikan penilaian dan saran pengembangan untuk Ruang Baca Pendidikan
            Matematika. Seluruh masukan tercatat langsung di dashboard pengelola.
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-rose-200/80 bg-white/90 px-4 py-2 text-xs font-bold text-rose-950 shadow-2xs backdrop-blur-md">
          <ShieldCheck className="size-4 text-red-700" aria-hidden="true" />
          <span>Terbuka untuk Mahasiswa, Dosen &amp; Tamu</span>
        </div>
      </div>

      {/* Unified Symmetrical Bento Frame */}
      <div className="feedback-glass-surface overflow-hidden">
        {/* BAND 1: Symmetrical 3-Part Score, Distribution & Governance Strip */}
        <div className="grid gap-5 border-b border-slate-200/80 p-6 sm:p-7 lg:grid-cols-12 lg:items-stretch lg:gap-6">
          {/* 1A. Maroon Score Medallion (4 cols) */}
          <div className="feedback-score-medallion flex flex-col items-center justify-center rounded-2xl px-6 py-5 text-center text-white lg:col-span-4">
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-black tracking-[-0.04em] tabular-nums sm:text-5xl">
                {formattedAverage}
              </span>
              {summary.totalCount > 0 && (
                <span className="text-sm font-bold text-rose-200">/ 5,0</span>
              )}
            </div>
            <div
              className="mt-2.5 flex items-center justify-center gap-1"
              aria-label={
                summary.totalCount > 0
                  ? `Rata-rata ${formattedAverage} dari 5 bintang`
                  : "Belum ada penilaian bintang"
              }
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const filled =
                  summary.totalCount > 0 &&
                  star <= Math.round(summary.averageRating);
                return (
                  <Star
                    key={star}
                    aria-hidden="true"
                    className={cn(
                      "size-4 transition-colors",
                      filled
                        ? "fill-amber-300 text-amber-300"
                        : "fill-white/15 text-white/35",
                    )}
                  />
                );
              })}
            </div>
            <p className="mt-2 text-xs font-semibold text-rose-100 tabular-nums">
              {summary.totalCount > 0
                ? `Berdasarkan ${summary.totalCount.toLocaleString("id-ID")} penilaian pengunjung`
                : "Belum ada penilaian masuk"}
            </p>
          </div>

          {/* 1B. 5-Star Distribution Bars (4 cols) */}
          <div
            className="flex flex-col justify-center space-y-2 rounded-2xl border border-slate-200/75 bg-white/80 px-5 py-4 lg:col-span-4"
            aria-label="Distribusi penilaian bintang"
          >
            {([5, 4, 3, 2, 1] as const).map((starLevel) => {
              const count = summary.distribution[starLevel] ?? 0;
              const percent =
                summary.totalCount > 0
                  ? Math.round((count / summary.totalCount) * 100)
                  : 0;
              return (
                <div
                  key={starLevel}
                  className="grid grid-cols-[38px_minmax(0,1fr)_36px] items-center gap-2.5 text-xs"
                >
                  <span className="inline-flex items-center gap-1 font-bold text-slate-700 tabular-nums">
                    <span>{starLevel}</span>
                    <Star
                      className="size-3.5 fill-amber-400 text-amber-500"
                      aria-hidden="true"
                    />
                  </span>
                  <div
                    className="h-2 overflow-hidden rounded-full bg-slate-200/80"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 via-rose-600 to-red-700 transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <span className="text-right font-semibold text-slate-600 tabular-nums">
                    {count.toLocaleString("id-ID")}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 1C. Alur & Privasi Masukan Summary (4 cols) */}
          <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-rose-200/65 bg-rose-50/45 px-5 py-4 lg:col-span-4">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-red-700 shadow-2xs border border-rose-200/70">
                <UserCheck className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">
                  Fleksibel &amp; Tanpa Login
                </p>
                <p className="text-xs text-slate-600">
                  Nama boleh dikosongkan untuk mengirim sebagai Anonim.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-amber-700 shadow-2xs border border-amber-200/70">
                <Eye className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">
                  Ulasan Terpilih di Beranda
                </p>
                <p className="text-xs text-slate-600">
                  Kesan positif terpilih tampil sebagai referensi pengunjung.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-white text-rose-800 shadow-2xs border border-rose-200/70">
                <Lock className="size-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-slate-900">
                  Kotak Saran ke Dashboard Admin
                </p>
                <p className="text-xs text-slate-600">
                  Saran teknis &amp; perbaikan langsung masuk ke pengelola.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* BAND 2: Equal-Height Symmetrical Interactive Form */}
        <div className="p-6 sm:p-8">
          {submittedState ? (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto max-w-xl py-6 text-center"
            >
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-emerald-200/80 bg-emerald-50 text-emerald-700 shadow-xs">
                <CheckCircle2 className="size-7" aria-hidden="true" />
              </div>
              <h3
                ref={successHeadingRef}
                tabIndex={-1}
                className="mt-4 text-xl font-black tracking-tight text-slate-900 outline-none"
              >
                Masukan Anda Telah Tercatat
              </h3>
              <p className="mx-auto mt-2 max-w-[52ch] text-sm leading-relaxed text-slate-600">
                {submittedState.message}
              </p>

              <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-2 text-xs font-semibold text-slate-700">
                {submittedState.isPublic ? (
                  <>
                    <Sparkles
                      className="size-3.5 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>
                      Ditampilkan pada Ulasan Terpilih &amp; Dashboard Admin
                    </span>
                  </>
                ) : (
                  <>
                    <Lock
                      className="size-3.5 text-rose-700"
                      aria-hidden="true"
                    />
                    <span>
                      Tersimpan privat untuk evaluasi di Dashboard Admin
                    </span>
                  </>
                )}
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={resetForAnotherEntry}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-red-300 hover:text-red-800"
                >
                  Kirim masukan atau saran lainnya
                </button>
              </div>
            </div>
          ) : (
            <form
              action="/api/reviews"
              method="POST"
              aria-labelledby={formTitleId}
              noValidate
              onSubmit={handleSubmit}
              className="space-y-6"
            >
              {/* Honeypot field hidden from human & assistive tech users */}
              <div className="visually-hidden-control" aria-hidden="true">
                <label htmlFor={honeypotId}>Jangan isi kolom ini</label>
                <input
                  id={honeypotId}
                  type="text"
                  name="website"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                />
              </div>

              {/* Form Top Bar: Title on Left + Interactive 5-Star Picker on Right */}
              <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h3
                    id={formTitleId}
                    className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl"
                  >
                    Tulis Penilaian &amp; Saran Perbaikan
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Pilih rating bintang, bagian fitur yang dinilai, lalu
                    tuliskan kesan atau usulan perbaikan Anda.
                  </p>
                </div>

                {/* Star Rating Fieldset aligned symmetrically in top bar */}
                <fieldset
                  aria-describedby={errors.rating ? ratingErrorId : undefined}
                  className="min-w-0 shrink-0 border-0 p-0 m-0"
                >
                  <legend className="visually-hidden-control">
                    Penilaian Keseluruhan (wajib dipilih, 1 sampai 5 bintang)
                  </legend>

                  <div
                    className="flex flex-wrap items-center gap-2.5"
                    onMouseLeave={() => setHoverRating(0)}
                  >
                    <div className="inline-flex items-center gap-1 rounded-2xl border border-slate-200/90 bg-slate-50/90 p-1.5">
                      {([1, 2, 3, 4, 5] as const).map((value) => {
                        const starId = `${baseId}-star-${value}`;
                        const isLit = value <= activeRating;
                        const isSelected = rating === value;
                        return (
                          <div key={value} className="relative">
                            <input
                              ref={value === 1 ? starFirstInputRef : undefined}
                              type="radio"
                              id={starId}
                              name="rating"
                              value={value}
                              checked={isSelected}
                              required
                              onChange={() => {
                                setRating(value);
                                if (errors.rating) {
                                  setErrors((prev) => ({
                                    ...prev,
                                    rating: undefined,
                                  }));
                                }
                              }}
                              className="visually-hidden-control"
                            />
                            <label
                              htmlFor={starId}
                              onMouseEnter={() => setHoverRating(value)}
                              className={cn(
                                "flex size-10 sm:size-11 cursor-pointer items-center justify-center rounded-xl transition-transform duration-150 hover:scale-105 active:scale-95",
                                isSelected
                                  ? "bg-amber-50 ring-1 ring-amber-300/90"
                                  : "hover:bg-white",
                              )}
                            >
                              <Star
                                aria-hidden="true"
                                className={cn(
                                  "size-6 transition-colors",
                                  isLit
                                    ? "fill-amber-400 text-amber-500"
                                    : "fill-slate-200/75 text-slate-400",
                                )}
                              />
                              <span className="visually-hidden-control">
                                {value} bintang — {REVIEW_RATING_LABELS[value]}
                              </span>
                            </label>
                          </div>
                        );
                      })}
                    </div>

                    <span
                      className={cn(
                        "inline-flex min-h-10 items-center rounded-xl px-3 py-1.5 text-xs font-bold transition-colors",
                        activeRating !== 0
                          ? "border border-amber-200/80 bg-amber-50 text-amber-950"
                          : "border border-slate-200/80 bg-slate-100 text-slate-700",
                      )}
                    >
                      {activeRating !== 0
                        ? `${activeRating}/5 · ${REVIEW_RATING_LABELS[activeRating]}`
                        : "Pilih 1–5 bintang *"}
                    </span>
                  </div>

                  {errors.rating && (
                    <p
                      id={ratingErrorId}
                      role="alert"
                      className="mt-1.5 text-xs font-semibold text-red-700 lg:text-right"
                    >
                      {errors.rating}
                    </p>
                  )}
                </fieldset>
              </div>

              {/* Full-Width 5-Column Equal Topic Selector (No Orphan Wrapping) */}
              <fieldset className="min-w-0 border-0 p-0 m-0">
                <legend className="text-xs font-bold text-slate-800">
                  Bagian Web yang Dinilai / Disarankan
                </legend>
                <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {REVIEW_CATEGORIES.map((cat, idx) => {
                    const catId = `${baseId}-cat-${cat.value}`;
                    const checked = category === cat.value;
                    const Icon = CATEGORY_ICONS[cat.value];
                    const isLastOdd = idx === REVIEW_CATEGORIES.length - 1;
                    return (
                      <div
                        key={cat.value}
                        className={cn(
                          "relative",
                          isLastOdd && "col-span-2 sm:col-span-1",
                        )}
                      >
                        <input
                          type="radio"
                          id={catId}
                          name="category"
                          value={cat.value}
                          checked={checked}
                          onChange={() => setCategory(cat.value)}
                          className="visually-hidden-control"
                        />
                        <label
                          htmlFor={catId}
                          className={cn(
                            "flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-center text-xs font-bold transition-colors",
                            checked
                              ? "border-rose-800 bg-rose-50 text-rose-950 ring-1 ring-rose-700/30"
                              : "border-slate-300/85 bg-white text-slate-700 hover:border-rose-300 hover:text-rose-900",
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-4 shrink-0",
                              checked ? "text-red-700" : "text-slate-500",
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{cat.shortLabel}</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              {/* Symmetrical 2-Column Body: Left (Context & Identity) | Right (Stretching Comment & Submit) */}
              <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
                {/* Left 5 Cols: Feedback Type + Visitor Role + Optional Name */}
                <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                  <fieldset className="min-w-0 border-0 p-0 m-0">
                    <legend className="text-xs font-bold text-slate-800">
                      Jenis Masukan
                    </legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {(
                        [
                          ["ulasan", "Ulasan Web"],
                          ["saran", "Saran Perbaikan"],
                        ] as const
                      ).map(([val, label]) => {
                        const radioId = `${baseId}-type-${val}`;
                        const checked = feedbackType === val;
                        return (
                          <div key={val} className="relative">
                            <input
                              type="radio"
                              id={radioId}
                              name="feedbackType"
                              value={val}
                              checked={checked}
                              onChange={() => setFeedbackType(val)}
                              className="visually-hidden-control"
                            />
                            <label
                              htmlFor={radioId}
                              className={cn(
                                "flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-center text-xs font-bold transition-colors",
                                checked
                                  ? "border-red-700 bg-red-700 text-white shadow-xs"
                                  : "border-slate-300/90 bg-white text-slate-700 hover:border-red-300 hover:text-red-800",
                              )}
                            >
                              {checked && (
                                <Check
                                  className="size-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{label}</span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </fieldset>

                  <fieldset className="min-w-0 border-0 p-0 m-0">
                    <legend className="text-xs font-bold text-slate-800">
                      Status Pengunjung
                    </legend>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {ALLOWED_VISITOR_ROLES.map((roleOpt) => {
                        const roleId = `${baseId}-role-${roleOpt}`;
                        const checked = visitorRole === roleOpt;
                        return (
                          <div key={roleOpt} className="relative">
                            <input
                              type="radio"
                              id={roleId}
                              name="visitorRole"
                              value={roleOpt}
                              checked={checked}
                              onChange={() => setVisitorRole(roleOpt)}
                              className="visually-hidden-control"
                            />
                            <label
                              htmlFor={roleId}
                              className={cn(
                                "flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 py-2 text-xs font-bold transition-colors",
                                checked
                                  ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                                  : "border-slate-300/90 bg-white text-slate-700 hover:border-slate-400",
                              )}
                            >
                              {roleOpt}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor={nameInputId}
                        className="text-xs font-bold text-slate-800"
                      >
                        Nama Anda{" "}
                        <span className="font-normal text-slate-500">
                          (Opsional)
                        </span>
                      </label>
                      <span id={nameHintId} className="text-xs text-slate-500">
                        Kosongkan untuk Anonim
                      </span>
                    </div>
                    <input
                      id={nameInputId}
                      name="reviewerName"
                      type="text"
                      autoComplete="name"
                      maxLength={60}
                      enterKeyHint="next"
                      value={reviewerName}
                      onChange={(e) => setReviewerName(e.target.value)}
                      aria-describedby={nameHintId}
                      placeholder="Contoh: Ahmad Fauzi"
                      className="mt-2 block min-h-12 w-full rounded-xl border border-slate-300/95 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 sm:text-sm"
                    />
                  </div>
                </div>

                {/* Right 7 Cols: Flex-Stretching Comment Textarea + Privacy & Submit Footer */}
                <div className="flex flex-col justify-between gap-3 lg:col-span-7">
                  <div className="flex flex-1 flex-col">
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor={commentInputId}
                        className="text-xs font-bold text-slate-800"
                      >
                        {feedbackType === "saran"
                          ? "Detail Saran atau Perbaikan Web"
                          : "Komentar, Kesan, & Masukan Anda"}{" "}
                        <span className="text-red-700" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <span
                        id={commentHintId}
                        className="text-xs font-medium text-slate-500 tabular-nums"
                      >
                        {comment.length} / 800 karakter
                      </span>
                    </div>

                    <textarea
                      ref={commentRef}
                      id={commentInputId}
                      name="comment"
                      rows={4}
                      required
                      minLength={10}
                      maxLength={800}
                      value={comment}
                      onChange={(e) => {
                        const val = e.target.value;
                        setComment(val);
                        if (errors.comment && !validateCommentText(val)) {
                          setErrors((prev) => ({
                            ...prev,
                            comment: undefined,
                          }));
                        }
                      }}
                      onBlur={() => {
                        if (comment.length > 0 || touchedComment) {
                          setTouchedComment(true);
                          setErrors((prev) => ({
                            ...prev,
                            comment: validateCommentText(comment),
                          }));
                        }
                      }}
                      aria-invalid={errors.comment ? "true" : undefined}
                      aria-describedby={
                        errors.comment
                          ? `${commentHintId} ${commentErrorId}`
                          : commentHintId
                      }
                      placeholder={
                        feedbackType === "saran"
                          ? "Jelaskan fitur yang perlu diperbaiki, kendala yang ditemui, atau ide pengembangan baru (minimal 10 karakter)..."
                          : "Bagikan pengalaman Anda menggunakan katalog buku/skripsi, pembaca flipbook, atau asisten AI Tama (minimal 10 karakter)..."
                      }
                      className={cn(
                        "mt-2 block min-h-[126px] w-full flex-1 resize-y rounded-xl border bg-white px-3.5 py-3 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors sm:text-sm",
                        errors.comment
                          ? "border-red-600 bg-red-50/25"
                          : "border-slate-300/95 hover:border-slate-400",
                      )}
                    />

                    {errors.comment && (
                      <p
                        id={commentErrorId}
                        role="alert"
                        className="mt-1.5 text-xs font-semibold text-red-700"
                      >
                        {errors.comment}
                      </p>
                    )}
                  </div>

                  {/* Aligned Bottom Action Row: Privacy Control + Primary Submit Button */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    {feedbackType === "saran" ? (
                      <div className="inline-flex min-h-12 flex-1 items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-2.5 text-xs text-slate-700">
                        <Lock
                          className="size-4 shrink-0 text-rose-700"
                          aria-hidden="true"
                        />
                        <span>
                          <strong className="font-bold text-slate-900">
                            Privat Admin:
                          </strong>{" "}
                          Masuk langsung ke kotak saran pengelola.
                        </span>
                      </div>
                    ) : (
                      <div className="flex min-h-12 flex-1 items-center gap-2.5 rounded-xl border border-slate-200/85 bg-slate-50/80 px-3.5 py-2.5">
                        <input
                          id={privateCheckboxId}
                          name="privateOnly"
                          type="checkbox"
                          checked={privateOnly}
                          onChange={(e) => setPrivateOnly(e.target.checked)}
                          className="size-4 shrink-0 cursor-pointer rounded border-slate-400"
                        />
                        <label
                          htmlFor={privateCheckboxId}
                          className="cursor-pointer text-xs leading-snug text-slate-700"
                        >
                          Kirim khusus untuk Admin (sembunyikan dari beranda)
                        </label>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="apple-btn-gradient inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-65"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2
                            className="size-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Mengirim…</span>
                        </>
                      ) : (
                        <>
                          <Send className="size-4" aria-hidden="true" />
                          <span>Kirim Masukan</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* BAND 3: Symmetrical Featured Public Reviews Strip */}
        <div className="border-t border-slate-200/80 bg-slate-50/60 px-6 py-5 sm:px-8 sm:py-6">
          {visibleReviews.length > 0 ? (
            <div>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold tracking-tight text-slate-900">
                    Ulasan Terpilih Pengunjung
                  </h3>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 border border-slate-200/80 tabular-nums">
                    {summary.featuredReviews.length} ditampilkan
                  </span>
                </div>

                {summary.featuredReviews.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllFeatured((prev) => !prev)}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-rose-300 hover:text-red-800"
                  >
                    {showAllFeatured ? (
                      <>
                        <span>Ringkas daftar</span>
                        <ChevronUp className="size-3.5" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <span>
                          Lihat {summary.featuredReviews.length - 3} lainnya
                        </span>
                        <ChevronDown className="size-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                )}
              </div>

              <div
                className={cn(
                  "grid gap-4 items-stretch",
                  visibleReviews.length === 1
                    ? "grid-cols-1"
                    : visibleReviews.length === 2
                      ? "grid-cols-1 md:grid-cols-2"
                      : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
                )}
              >
                {visibleReviews.map((item) => (
                  <FeaturedReviewNote key={item.id} item={item} />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300/85 bg-white/80 px-5 py-4 text-center sm:flex-row sm:text-left">
              <div className="flex flex-col items-center gap-3 sm:flex-row">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700 border border-rose-200/70">
                  <MessageSquareHeart className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-slate-900">
                    Jadilah pengunjung pertama yang berbagi ulasan publik
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Ulasan terpilih dari pengunjung akan tampil sejajar di area
                    ini, sedangkan saran perbaikan masuk ke pengelola.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                Menunggu ulasan pertama
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function FeaturedReviewNote({ item }: { item: PublicReviewItem }) {
  const CategoryIcon = CATEGORY_ICONS[item.category] ?? LayoutGrid;
  const initials = item.reviewerName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-4 shadow-2xs transition-colors hover:border-rose-200">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-rose-200/70 bg-gradient-to-br from-rose-100 to-red-50 text-xs font-extrabold text-red-900"
            >
              {initials || "PA"}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-xs font-extrabold text-slate-900">
                  {item.reviewerName}
                </p>
                <span
                  className={cn(
                    "rounded-md border px-1.5 py-0.5 text-xs font-bold",
                    ROLE_STYLES[item.visitorRole] ?? ROLE_STYLES.Umum,
                  )}
                >
                  {item.visitorRole}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {formatDate(item.createdAt)}
              </p>
            </div>
          </div>

          <div
            className="flex shrink-0 items-center gap-0.5"
            aria-label={`Penilaian ${item.rating} dari 5 bintang`}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                aria-hidden="true"
                className={cn(
                  "size-3.5",
                  n <= item.rating
                    ? "fill-amber-400 text-amber-500"
                    : "fill-slate-200 text-slate-300",
                )}
              />
            ))}
          </div>
        </div>

        <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-700">
          {item.comment}
        </p>
      </div>

      <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs font-semibold text-slate-500">
        <CategoryIcon className="size-3.5 text-rose-700" aria-hidden="true" />
        <span>{REVIEW_CATEGORY_SHORT_LABELS[item.category]}</span>
      </div>
    </article>
  );
}
