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
  Dosen: "bg-slate-100 text-slate-800 border-slate-200/90",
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
      nextErrors.rating =
        "Pilih penilaian bintang (1 sampai 5) terlebih dahulu.";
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
          data.error ||
            "Masukan belum dapat dikirim. Silakan coba sesaat lagi.",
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
      : "0,0";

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
      className="feedback-showcase relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pb-24 pt-8 sm:px-6"
    >
      {/* Focused Editorial Heading Stack (no eyebrow, no floating right badge) */}
      <div className="mb-8 max-w-2xl">
        <h2 className="text-2xl font-black tracking-[-0.03em] text-slate-900 sm:text-3xl text-balance">
          Penilaian &amp; Masukan Pengunjung
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Bagikan kesan membaca atau usulan perbaikan untuk Ruang Baca Pendidikan
          Matematika. Seluruh masukan tercatat langsung di dashboard pengelola
          tanpa perlu login.
        </p>
      </div>

      {/* Unified Architectural Glass Surface */}
      <div className="feedback-glass-surface overflow-hidden">
        {/* BAND 1: Airy, Balanced Score & Star Summary */}
        <div className="grid gap-8 border-b border-slate-200/80 p-6 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-10">
          {/* Left: Maroon Score Jewel + Clear Typographic Summary */}
          <div className="flex items-center gap-4 sm:gap-5 lg:col-span-6">
            <div className="feedback-score-medallion flex size-22 shrink-0 flex-col items-center justify-center rounded-2xl text-white sm:size-28">
              <span className="text-3xl font-black tracking-[-0.04em] tabular-nums sm:text-4xl">
                {formattedAverage}
              </span>
              <span className="mt-1 text-xs font-semibold text-rose-100">
                dari 5,0
              </span>
            </div>

            <div className="min-w-0 space-y-1.5 sm:space-y-2">
              <div
                className="flex items-center gap-1.5"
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
                        "size-5 transition-colors",
                        filled
                          ? "fill-amber-400 text-amber-500"
                          : "fill-slate-200 text-slate-300",
                      )}
                    />
                  );
                })}
              </div>

              <p className="text-sm font-extrabold text-slate-900">
                {summary.totalCount > 0
                  ? `${summary.totalCount.toLocaleString("id-ID")} Penilaian Pengunjung`
                  : "Belum Ada Penilaian Masuk"}
              </p>

              <p className="max-w-md text-xs leading-relaxed text-slate-600">
                Ulasan terpilih ditampilkan sebagai referensi bersama, sedangkan
                saran teknis diteruskan secara privat ke pengelola.
              </p>
            </div>
          </div>

          {/* Right: Clean, Breathable 5-Star Distribution */}
          <div
            className="grid grid-cols-5 gap-2 sm:gap-3 lg:col-span-6"
            aria-label="Ringkasan jumlah tiap bintang"
          >
            {([5, 4, 3, 2, 1] as const).map((starLevel) => {
              const count = summary.distribution[starLevel] ?? 0;
              const isDominant = summary.totalCount > 0 && count > 0;
              return (
                <div
                  key={starLevel}
                  className={cn(
                    "flex flex-col items-center justify-center rounded-2xl border px-1.5 py-2.5 text-center transition-colors sm:px-2 sm:py-3.5",
                    isDominant
                      ? "border-rose-200/80 bg-rose-50/45"
                      : "border-slate-200/75 bg-slate-50/65",
                  )}
                >
                  <span className="inline-flex items-center gap-0.5 sm:gap-1 text-xs font-bold text-slate-700 tabular-nums">
                    <span>{starLevel}</span>
                    <Star
                      className="size-3.5 fill-amber-400 text-amber-500"
                      aria-hidden="true"
                    />
                  </span>
                  <strong className="mt-1 text-base font-extrabold text-slate-900 tabular-nums sm:mt-1.5 sm:text-lg">
                    {count.toLocaleString("id-ID")}
                  </strong>
                  <span className="mt-0.5 hidden text-xs text-slate-500 sm:inline">
                    ulasan
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* BAND 2: Spacious, Uncluttered Interactive Form */}
        <div className="p-6 sm:p-8 lg:p-10">
          {submittedState ? (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto max-w-xl py-8 text-center"
            >
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-emerald-200/80 bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-7" aria-hidden="true" />
              </div>
              <h3
                ref={successHeadingRef}
                tabIndex={-1}
                className="mt-5 text-xl font-black tracking-tight text-slate-900 outline-none"
              >
                Masukan Anda Telah Tercatat
              </h3>
              <p className="mx-auto mt-2.5 max-w-[50ch] text-sm leading-relaxed text-slate-600">
                {submittedState.message}
              </p>

              <div className="mx-auto mt-6 inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700">
                {submittedState.isPublic ? (
                  <>
                    <Sparkles
                      className="size-4 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>
                      Ditampilkan pada Ulasan Terpilih &amp; Dashboard Admin
                    </span>
                  </>
                ) : (
                  <>
                    <Lock
                      className="size-4 text-red-700"
                      aria-hidden="true"
                    />
                    <span>
                      Tersimpan privat untuk evaluasi di Dashboard Admin
                    </span>
                  </>
                )}
              </div>

              <div className="mt-7">
                <button
                  type="button"
                  onClick={resetForAnotherEntry}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-slate-800 transition-colors hover:border-red-300 hover:text-red-800 active:scale-[0.98]"
                >
                  Kirim masukan lainnya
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
              className="flex flex-col gap-8"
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

              {/* Row 1: Form Header + Spacious Star Picker */}
              <div className="flex flex-col gap-5 border-b border-slate-200/75 pb-7 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1.5">
                  <h3
                    id={formTitleId}
                    className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl"
                  >
                    Tulis Penilaian &amp; Saran Perbaikan
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Pilih rating bintang dan bagian web yang ingin Anda nilai
                    atau beri masukan.
                  </p>
                </div>

                <fieldset
                  aria-describedby={errors.rating ? ratingErrorId : undefined}
                  className="min-w-0 shrink-0 border-0 p-0"
                >
                  <legend className="visually-hidden-control">
                    Penilaian Keseluruhan (wajib dipilih, 1 sampai 5 bintang)
                  </legend>

                  <div
                    className="flex flex-wrap items-center gap-3.5"
                    onMouseLeave={() => setHoverRating(0)}
                  >
                    <div className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-50/80 px-2.5 py-1.5">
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
                                "flex size-11 cursor-pointer items-center justify-center rounded-xl transition-transform duration-150 hover:scale-105 active:scale-95",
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
                                    : "fill-slate-200 text-slate-400",
                                )}
                              />
                              <span className="visually-hidden-control">
                                {value} bintang: {REVIEW_RATING_LABELS[value]}
                              </span>
                            </label>
                          </div>
                        );
                      })}
                    </div>

                    <span
                      className={cn(
                        "text-xs font-bold",
                        activeRating !== 0
                          ? "text-amber-900"
                          : "text-slate-500",
                      )}
                    >
                      {activeRating !== 0
                        ? `${activeRating} dari 5: ${REVIEW_RATING_LABELS[activeRating]}`
                        : "Pilih 1 sampai 5 bintang *"}
                    </span>
                  </div>

                  {errors.rating && (
                    <p
                      id={ratingErrorId}
                      role="alert"
                      className="mt-2 text-xs font-semibold text-red-700 lg:text-right"
                    >
                      {errors.rating}
                    </p>
                  )}
                </fieldset>
              </div>

              {/* Row 2: 5 Equal Topic Tiles with Generous Breathing Room */}
              <fieldset className="min-w-0 border-0 p-0">
                <legend className="block pb-3 text-xs font-bold text-slate-800">
                  Bagian Web yang Dinilai atau Disarankan
                </legend>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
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
                            "flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-3 text-center text-xs font-bold transition-all active:scale-[0.98] sm:gap-2.5 sm:px-4",
                            checked
                              ? "border-red-700 bg-rose-50/80 text-red-900 shadow-2xs"
                              : "border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/60",
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-4 shrink-0",
                              checked ? "text-red-700" : "text-slate-400",
                            )}
                            aria-hidden="true"
                          />
                          <span className="whitespace-nowrap">
                            {cat.shortLabel}
                          </span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              {/* Row 3: Symmetrical 2-Column Body with Calm Segmented Tracks & Generous Gaps */}
              <div className="grid gap-7 lg:grid-cols-12 lg:items-stretch lg:gap-10">
                {/* Left 5 Cols: Calm Segmented Controls + Optional Name */}
                <div className="flex flex-col justify-between gap-6 lg:col-span-5">
                  <fieldset className="min-w-0 border-0 p-0">
                    <legend className="block pb-2.5 text-xs font-bold text-slate-800">
                      Jenis Masukan
                    </legend>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100/85 p-1.5">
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
                                "flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-bold transition-all",
                                checked
                                  ? "bg-white text-red-800 shadow-xs ring-1 ring-slate-200/90"
                                  : "text-slate-600 hover:text-slate-900",
                              )}
                            >
                              {label}
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </fieldset>

                  <fieldset className="min-w-0 border-0 p-0">
                    <legend className="block pb-2.5 text-xs font-bold text-slate-800">
                      Status Pengunjung
                    </legend>
                    <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-100/85 p-1.5">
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
                                "flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-2.5 py-2 text-xs font-bold transition-all",
                                checked
                                  ? "bg-white text-red-800 shadow-xs ring-1 ring-slate-200/90"
                                  : "text-slate-600 hover:text-slate-900",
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
                    <div className="mb-2.5 flex items-baseline justify-between gap-3">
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
                      placeholder="Contoh: Rizky Pratama"
                      className="block min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 sm:text-sm"
                    />
                  </div>
                </div>

                {/* Right 7 Cols: Spacious Textarea + Clean Unboxed Footer Action */}
                <div className="flex flex-col justify-between gap-5 lg:col-span-7">
                  <div className="flex flex-1 flex-col">
                    <div className="mb-2.5 flex items-baseline justify-between gap-3">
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
                        {comment.length} / 800
                      </span>
                    </div>

                    <textarea
                      ref={commentRef}
                      id={commentInputId}
                      name="comment"
                      rows={5}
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
                          ? "Ceritakan bagian mana yang perlu diperbaiki, kendala yang ditemui, atau fitur yang diharapkan (minimal 10 karakter)..."
                          : "Bagikan pengalaman Anda menggunakan katalog koleksi, pembaca flipbook, atau asisten AI Tama (minimal 10 karakter)..."
                      }
                      className={cn(
                        "block min-h-[156px] w-full flex-1 resize-y rounded-xl border bg-white px-4 py-3.5 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors sm:text-sm",
                        errors.comment
                          ? "border-red-600 bg-red-50/25"
                          : "border-slate-300 hover:border-slate-400",
                      )}
                    />

                    {errors.comment && (
                      <p
                        id={commentErrorId}
                        role="alert"
                        className="mt-2 text-xs font-semibold text-red-700"
                      >
                        {errors.comment}
                      </p>
                    )}
                  </div>

                  {/* Clean Unboxed Privacy Note + Single High-Contrast Primary CTA */}
                  <div className="flex flex-col gap-4 pt-1 sm:flex-row sm:items-center sm:justify-between">
                    {feedbackType === "saran" ? (
                      <p className="inline-flex items-center gap-2 text-xs leading-relaxed text-slate-600">
                        <Lock
                          className="size-4 shrink-0 text-red-700"
                          aria-hidden="true"
                        />
                        <span>
                          Saran perbaikan otomatis dikirim secara privat ke
                          Dashboard Admin.
                        </span>
                      </p>
                    ) : (
                      <div className="flex items-center gap-2.5">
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
                          className="cursor-pointer text-xs leading-relaxed text-slate-600"
                        >
                          Sembunyikan komentar dari beranda (khusus Admin)
                        </label>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="apple-btn-gradient inline-flex min-h-12 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl px-7 py-3 text-sm font-extrabold text-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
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

        {/* BAND 3: Curated Public Reviews Strip */}
        <div className="border-t border-slate-200/80 bg-slate-50/55 px-6 py-6 sm:px-8 lg:px-10">
          {visibleReviews.length > 0 ? (
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-sm font-extrabold tracking-tight text-slate-900">
                    Ulasan Terpilih Pengunjung
                  </h3>
                  <span className="rounded-full border border-slate-200/80 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums">
                    {summary.featuredReviews.length} ditampilkan
                  </span>
                </div>

                {summary.featuredReviews.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllFeatured((prev) => !prev)}
                    className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 transition-colors hover:border-rose-300 hover:text-red-800"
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
                  "grid items-stretch gap-5",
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
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex items-center gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-rose-200/70 bg-white text-red-700 shadow-2xs">
                  <MessageSquareHeart className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-extrabold text-slate-900">
                    Jadilah pengunjung pertama yang berbagi ulasan publik
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Ulasan terpilih dari sivitas akademika dan tamu akan tampil
                    sejajar pada bagian ini.
                  </p>
                </div>
              </div>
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
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-2xs transition-colors hover:border-rose-200">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-rose-200/70 bg-rose-50 text-xs font-extrabold text-red-900"
            >
              {initials || "PA"}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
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
              <p className="mt-1 text-xs text-slate-500">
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

        <p className="mt-3.5 line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-slate-700">
          {item.comment}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-500">
        <CategoryIcon className="size-3.5 text-red-700" aria-hidden="true" />
        <span>{REVIEW_CATEGORY_SHORT_LABELS[item.category]}</span>
      </div>
    </article>
  );
}
