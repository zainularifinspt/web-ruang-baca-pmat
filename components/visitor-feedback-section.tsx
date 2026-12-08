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
      {/* Section Heading — clean hierarchy without eyebrow/kicker */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-black tracking-[-0.03em] text-slate-900 sm:text-3xl text-balance">
            Penilaian &amp; Masukan Pengunjung
          </h2>
          <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-slate-600">
            Bantu kami menyempurnakan portal Ruang Baca Pendidikan Matematika.
            Setiap rating, kesan membaca, maupun saran perbaikan fitur langsung
            diterima oleh tim pengelola di dashboard admin.
          </p>
        </div>

        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-rose-200/80 bg-white/85 px-4 py-2 text-xs font-bold text-rose-950 shadow-2xs backdrop-blur-md">
          <ShieldCheck className="size-4 text-red-700" aria-hidden="true" />
          <span>Terbuka untuk Mahasiswa, Dosen &amp; Tamu</span>
        </div>
      </div>

      {/* Main Split Grid: Left (Rating Ledger + Selected Public Voices) | Right (Interactive Form) */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1.18fr)] lg:items-start">
        {/* LEFT COLUMN: Score Medallion, Distribution, and Curated Reviews */}
        <div className="space-y-5">
          <div className="feedback-glass-surface p-6 sm:p-7">
            <div className="grid gap-6 sm:grid-cols-[176px_minmax(0,1fr)] sm:items-center">
              {/* Maroon Glass Score Medallion */}
              <div className="feedback-score-medallion flex flex-col items-center justify-center rounded-2xl px-5 py-6 text-center text-white">
                <span className="text-4xl font-black tracking-[-0.04em] tabular-nums sm:text-5xl">
                  {formattedAverage}
                </span>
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
                    ? `${summary.totalCount.toLocaleString("id-ID")} penilaian masuk`
                    : "Belum ada penilaian"}
                </p>
              </div>

              {/* 5-Star Distribution Bars */}
              <div className="space-y-2.5" aria-label="Distribusi penilaian bintang">
                {([5, 4, 3, 2, 1] as const).map((starLevel) => {
                  const count = summary.distribution[starLevel] ?? 0;
                  const percent =
                    summary.totalCount > 0
                      ? Math.round((count / summary.totalCount) * 100)
                      : 0;
                  return (
                    <div
                      key={starLevel}
                      className="grid grid-cols-[44px_minmax(0,1fr)_42px] items-center gap-2.5 text-xs"
                    >
                      <span className="inline-flex items-center gap-1 font-bold text-slate-700 tabular-nums">
                        <span>{starLevel}</span>
                        <Star
                          className="size-3.5 fill-amber-400 text-amber-500"
                          aria-hidden="true"
                        />
                      </span>
                      <div
                        className="h-2.5 overflow-hidden rounded-full bg-slate-200/75"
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
            </div>

            {/* Curated Public Reviews Stream */}
            <div className="mt-6 border-t border-slate-200/80 pt-5">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold tracking-tight text-slate-900">
                  Ulasan Terpilih Pengunjung
                </h3>
                {summary.featuredReviews.length > 0 && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                    {summary.featuredReviews.length} ditampilkan
                  </span>
                )}
              </div>

              {visibleReviews.length > 0 ? (
                <div className="space-y-3">
                  {visibleReviews.map((item) => (
                    <FeaturedReviewNote key={item.id} item={item} />
                  ))}

                  {summary.featuredReviews.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllFeatured((prev) => !prev)}
                      className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 bg-white/80 px-3 py-2 text-xs font-bold text-slate-700 transition-colors hover:border-rose-300 hover:bg-white hover:text-red-800 cursor-pointer"
                    >
                      {showAllFeatured ? (
                        <>
                          <span>Ringkas daftar ulasan</span>
                          <ChevronUp className="size-3.5" aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          <span>
                            Lihat {summary.featuredReviews.length - 3} ulasan
                            terpilih lainnya
                          </span>
                          <ChevronDown className="size-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300/80 bg-slate-50/70 px-4 py-6 text-center">
                  <MessageSquareHeart
                    className="mx-auto size-6 text-rose-700"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-xs font-bold text-slate-800">
                    Jadilah pengunjung pertama yang berbagi ulasan
                  </p>
                  <p className="mx-auto mt-1 max-w-[44ch] text-xs leading-relaxed text-slate-600">
                    Ulasan positif pilihan pengunjung akan tampil di sini,
                    sedangkan kritik dan saran teknis diteruskan langsung ke
                    tim pengelola.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Rating & Improvement Suggestion Form */}
        <div className="feedback-glass-surface p-6 sm:p-8">
          {submittedState ? (
            <div
              role="status"
              aria-live="polite"
              className="py-6 text-center sm:py-10"
            >
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs">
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
                    <span>Ditampilkan pada Ulasan Terpilih &amp; Dashboard Admin</span>
                  </>
                ) : (
                  <>
                    <Lock
                      className="size-3.5 text-rose-700"
                      aria-hidden="true"
                    />
                    <span>Tersimpan privat untuk evaluasi di Dashboard Admin</span>
                  </>
                )}
              </div>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={resetForAnotherEntry}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-red-300 hover:text-red-800 cursor-pointer"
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
              <div className="border-b border-slate-200/80 pb-4">
                <h3
                  id={formTitleId}
                  className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl"
                >
                  Tulis Penilaian &amp; Saran Perbaikan
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Tidak perlu login. Identitas boleh dikosongkan bila ingin
                  memberi masukan secara anonim.
                </p>
              </div>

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

              {/* 1. Star Rating Fieldset */}
              <fieldset
                aria-describedby={errors.rating ? ratingErrorId : undefined}
                className="min-w-0 border-0 p-0 m-0"
              >
                <legend className="text-xs font-bold text-slate-800">
                  Penilaian Keseluruhan{" "}
                  <span className="text-red-700" aria-hidden="true">
                    *
                  </span>
                </legend>

                <div
                  className="mt-2 flex flex-wrap items-center gap-3"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  <div className="inline-flex items-center gap-1 rounded-2xl border border-slate-200/90 bg-slate-50/85 p-1.5">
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
                              "flex size-11 sm:size-12 cursor-pointer items-center justify-center rounded-xl transition-transform duration-150 hover:scale-105 active:scale-95",
                              isSelected
                                ? "bg-amber-50 ring-1 ring-amber-300/90"
                                : "hover:bg-white",
                            )}
                          >
                            <Star
                              aria-hidden="true"
                              className={cn(
                                "size-6 sm:size-7 transition-colors",
                                isLit
                                  ? "fill-amber-400 text-amber-500"
                                  : "fill-slate-200/70 text-slate-400",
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
                      "rounded-xl px-3 py-1.5 text-xs font-bold transition-colors",
                      activeRating > 0
                        ? "bg-amber-50 text-amber-950 border border-amber-200/80"
                        : "bg-slate-100 text-slate-600",
                    )}
                  >
                    {activeRating !== 0
                      ? `${activeRating}/5 · ${REVIEW_RATING_LABELS[activeRating]}`
                      : "Pilih 1–5 bintang"}
                  </span>
                </div>

                {errors.rating && (
                  <p
                    id={ratingErrorId}
                    role="alert"
                    className="mt-2 text-xs font-semibold text-red-700"
                  >
                    {errors.rating}
                  </p>
                )}
              </fieldset>

              {/* 2. Feedback Type & Topic Category */}
              <div className="grid gap-5 sm:grid-cols-2">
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
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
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
              </div>

              {/* 3. Topic Category Chips */}
              <fieldset className="min-w-0 border-0 p-0 m-0">
                <legend className="text-xs font-bold text-slate-800">
                   Bagian Web yang Dinilai / Disarankan
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {REVIEW_CATEGORIES.map((cat) => {
                    const catId = `${baseId}-cat-${cat.value}`;
                    const checked = category === cat.value;
                    const Icon = CATEGORY_ICONS[cat.value];
                    return (
                      <div key={cat.value} className="relative">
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
                            "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                            checked
                              ? "border-rose-800 bg-rose-50 text-rose-950 ring-1 ring-rose-700/30"
                              : "border-slate-300/85 bg-white text-slate-700 hover:border-rose-300 hover:text-rose-900",
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-3.5 shrink-0",
                              checked ? "text-red-700" : "text-slate-500",
                            )}
                            aria-hidden="true"
                          />
                          <span>{cat.shortLabel}</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              {/* 4. Optional Name */}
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
                  className="mt-1.5 block min-h-12 w-full rounded-xl border border-slate-300/95 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 sm:text-sm"
                />
              </div>

              {/* 5. Comment / Improvement Suggestion Textarea */}
              <div>
                <label
                  htmlFor={commentInputId}
                  className="block text-xs font-bold text-slate-800"
                >
                  {feedbackType === "saran"
                    ? "Detail Saran atau Perbaikan yang Diinginkan"
                    : "Komentar, Kesan, & Masukan Anda"}{" "}
                  <span className="text-red-700" aria-hidden="true">
                    *
                  </span>
                </label>
                <p
                  id={commentHintId}
                  className="mt-1 text-xs leading-relaxed text-slate-500"
                >
                  {feedbackType === "saran"
                    ? "Jelaskan fitur yang perlu diperbaiki, kendala yang ditemui, atau ide pengembangan baru (10–800 karakter)."
                    : "Bagikan pengalaman Anda menggunakan katalog, pembaca PDF/flipbook, atau asisten AI Tama (10–800 karakter)."}
                </p>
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
                      setErrors((prev) => ({ ...prev, comment: undefined }));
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
                      ? "Contoh: Akan sangat membantu jika filter skripsi bisa dikelompokkan berdasarkan topik pembelajaran..."
                      : "Contoh: Pencarian e-book dan skripsi mudah digunakan, serta chatbot Tama membantu merangkum isi..."
                  }
                  className={cn(
                    "mt-2 block w-full resize-y rounded-xl border bg-white px-3.5 py-3 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors sm:text-sm",
                    errors.comment
                      ? "border-red-600 bg-red-50/25"
                      : "border-slate-300/95 hover:border-slate-400",
                  )}
                />
                <div className="mt-1.5 flex items-start justify-between gap-3">
                  {errors.comment ? (
                    <p
                      id={commentErrorId}
                      role="alert"
                      className="text-xs font-semibold text-red-700"
                    >
                      {errors.comment}
                    </p>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Minimal 10 karakter
                    </span>
                  )}
                  <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
                    {comment.length} / 800
                  </span>
                </div>
              </div>

              {/* 6. Visibility / Privacy Notice */}
              {feedbackType === "saran" ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/90 px-3.5 py-3 text-xs text-slate-700">
                  <Lock
                    className="mt-0.5 size-4 shrink-0 text-rose-700"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-bold text-slate-900">
                      Kotak Saran Privat:
                    </strong>{" "}
                    Saran perbaikan langsung masuk ke Dashboard Admin untuk
                    ditindaklanjuti dan tidak otomatis dipublikasikan di
                    beranda.
                  </span>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/85 bg-slate-50/80 px-3.5 py-3">
                  <input
                    id={privateCheckboxId}
                    name="privateOnly"
                    type="checkbox"
                    checked={privateOnly}
                    onChange={(e) => setPrivateOnly(e.target.checked)}
                    className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-slate-400"
                  />
                  <label
                    htmlFor={privateCheckboxId}
                    className="cursor-pointer text-xs leading-relaxed text-slate-700"
                  >
                    Kirim khusus untuk tim Admin (jangan tampilkan komentar saya
                    pada daftar ulasan publik di beranda)
                  </label>
                </div>
              )}

              {/* 7. Submit Action */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="apple-btn-gradient flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-65"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Mengirim Masukan…</span>
                  </>
                ) : (
                  <>
                    <Send className="size-4" aria-hidden="true" />
                    <span>Kirim Penilaian &amp; Masukan</span>
                  </>
                )}
              </button>
            </form>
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
    <article className="rounded-2xl border border-slate-200/85 bg-white/90 p-4 shadow-2xs transition-colors hover:border-rose-200">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-100 to-red-50 text-xs font-extrabold text-red-900 border border-rose-200/70"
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

      <p className="mt-3 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
        {item.comment}
      </p>

      <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
        <CategoryIcon className="size-3.5 text-rose-700" aria-hidden="true" />
        <span>{REVIEW_CATEGORY_SHORT_LABELS[item.category]}</span>
      </div>
    </article>
  );
}
