"use client";

import { useId, useRef, useState, type FormEvent, type RefObject } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Loader2,
  Lock,
  MessageSquareQuote,
  PencilLine,
  Star,
  X,
} from "lucide-react";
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

const RATINGS = [1, 2, 3, 4, 5] as const;
type Rating = (typeof RATINGS)[number];

const field =
  "mt-2 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 placeholder:text-slate-500 hover:border-slate-400 sm:text-sm";
const action =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-800 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-red-900 disabled:cursor-wait disabled:opacity-60";

function Stars({ value }: { value: number }) {
  return (
    <span
      className="inline-flex gap-0.5"
      role="img"
      aria-label={`${value.toLocaleString("id-ID")} dari 5 bintang`}
    >
      {RATINGS.map((n) => (
        <Star
          key={n}
          aria-hidden="true"
          className={cn(
            "size-[1em] fill-current",
            n <= Math.round(value) ? "text-amber-500" : "text-slate-200",
          )}
        />
      ))}
    </span>
  );
}

function RatingSummary({ summary }: { summary: PublicReviewSummary }) {
  const average = summary.averageRating.toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return (
    <div className="flex items-center gap-6 sm:gap-10 lg:gap-7">
      <div className="flex shrink-0 flex-col items-center gap-2">
        <span
          aria-hidden="true"
          className="text-5xl font-extrabold tracking-tight text-slate-900 tabular-nums"
        >
          {average}
        </span>
        <Stars value={summary.averageRating} />
        <span className="text-xs text-slate-600">
          {summary.totalCount.toLocaleString("id-ID")} penilaian
        </span>
      </div>
      <ul
        aria-label="Jumlah penilaian per bintang"
        className="min-w-0 flex-1 space-y-1.5 text-xs font-medium tabular-nums text-slate-600"
      >
        {([5, 4, 3, 2, 1] as const).map((level) => {
          const count = summary.distribution[level] ?? 0;
          return (
            <li key={level} className="flex items-center gap-2.5">
              <span>
                {level}
                <span className="sr-only"> bintang, </span>
              </span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <span
                  className="block h-full rounded-full bg-amber-400"
                  style={{ width: `${(100 * count) / summary.totalCount}%` }}
                />
              </span>
              <span className="min-w-[2ch] text-right">
                {count}
                <span className="sr-only"> penilaian</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FeaturedReviewNote({ item }: { item: PublicReviewItem }) {
  const initials = item.reviewerName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <article className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <Stars value={item.rating} />
        <span className="text-xs font-medium text-slate-600">
          {REVIEW_CATEGORY_SHORT_LABELS[item.category]}
        </span>
      </div>
      <blockquote className="whitespace-pre-line text-[15px] leading-7 text-slate-800 [overflow-wrap:anywhere]">
        “{item.comment}”
      </blockquote>
      <div className="flex items-center gap-2.5 text-xs text-slate-600">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-rose-50 font-bold text-red-900"
        >
          {initials}
        </span>
        <div className="min-w-0">
          <p className="font-bold text-slate-900 [overflow-wrap:anywhere]">
            {item.reviewerName}
          </p>
          <p className="mt-0.5">
            {item.visitorRole} ·{" "}
            <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
          </p>
        </div>
      </div>
    </article>
  );
}

function RatingInput({
  rating,
  onSelect,
  firstInputRef,
  error,
}: {
  rating: Rating | 0;
  onSelect: (value: Rating) => void;
  firstInputRef: RefObject<HTMLInputElement | null>;
  error?: string;
}) {
  const [hover, setHover] = useState<Rating | 0>(0);
  const active = hover || rating;
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="font-semibold">
        Penilaian Anda<span className="sr-only"> (wajib)</span>
      </legend>
      <div className="-ml-2 flex w-fit" onPointerLeave={() => setHover(0)}>
        {RATINGS.map((n) => (
          <label
            key={n}
            className="flex size-11 cursor-pointer items-center justify-center rounded-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-red-800"
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") setHover(n);
            }}
          >
            <input
              type="radio"
              name="rating"
              className="sr-only"
              ref={n === 1 ? firstInputRef : undefined}
              value={n}
              checked={rating === n}
              required
              onChange={() => {
                setHover(0);
                onSelect(n);
              }}
              aria-label={`${n} bintang, ${REVIEW_RATING_LABELS[n]}`}
            />
            <Star
              aria-hidden="true"
              strokeWidth={1.6}
              className={cn(
                "size-7 motion-safe:transition-[color,transform,fill] motion-safe:active:scale-90",
                n <= active
                  ? "fill-amber-400 text-amber-500"
                  : "text-slate-500",
              )}
            />
          </label>
        ))}
      </div>
      {error ? (
        <p className="text-xs text-red-800" id={errorId} role="alert">
          {error}
        </p>
      ) : (
        <p className="text-xs text-slate-600">
          {active ? REVIEW_RATING_LABELS[active] : "Pilih 1 sampai 5 bintang"}
        </p>
      )}
    </fieldset>
  );
}

export function VisitorFeedbackSection({
  initialSummary,
}: {
  initialSummary: PublicReviewSummary;
}) {
  const baseId = useId();
  const [summary, setSummary] = useState<PublicReviewSummary>(initialSummary);
  const [showAllFeatured, setShowAllFeatured] = useState(false);

  const [formOpen, setFormOpen] = useState(false);

  // Form state
  const [rating, setRating] = useState<Rating | 0>(0);
  const [feedbackType, setFeedbackType] =
    useState<ReviewFeedbackType>("ulasan");
  const [category, setCategory] = useState<ReviewCategory>("tampilan");
  const [visitorRole, setVisitorRole] = useState<VisitorStatus>("Mahasiswa");
  const [reviewerName, setReviewerName] = useState("");
  const [comment, setComment] = useState("");
  const [privateOnly, setPrivateOnly] = useState(false);
  const [honeypot, setHoneypot] = useState("");

  // Validation & submission state
  const [errors, setErrors] = useState<{
    rating?: string;
    comment?: string;
    submit?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const starFirstInputRef = useRef<HTMLInputElement>(null);
  const commentRef = useRef<HTMLTextAreaElement>(null);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);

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

      setSuccessMessage(
        data.message || "Terima kasih! Masukan Anda telah diterima.",
      );

      requestAnimationFrame(() => {
        successHeadingRef.current?.focus();
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Terjadi kendala jaringan saat mengirim masukan.";
      setErrors({ submit: msg });
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetForAnotherEntry() {
    setRating(0);
    setComment("");
    setPrivateOnly(false);
    setErrors({});
    setSuccessMessage("");
    requestAnimationFrame(() => starFirstInputRef.current?.focus());
  }

  const [firstReview, ...otherReviews] = summary.featuredReviews;
  const isSuggestion = feedbackType === "saran";

  function toggleForm() {
    if (formOpen) {
      setFormOpen(false);
    } else {
      setFormOpen(true);
      if (successMessage) return resetForAnotherEntry();
      requestAnimationFrame(() =>
        starFirstInputRef.current?.focus({ preventScroll: true }),
      );
    }
  }

  return (
    <section
      id="ulasan"
      aria-labelledby={baseId}
      className="feedback-showcase relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pb-24 pt-8 sm:px-6"
    >
      <div className="feedback-glass-surface px-5 sm:px-8 lg:px-10">
        <header className="flex flex-col gap-5 py-6 sm:flex-row sm:items-center sm:justify-between sm:py-8">
          <div>
            <h2
              id={baseId}
              className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
            >
              Ulasan pengunjung
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Bagikan kesan atau saran tanpa login.
            </p>
          </div>
          <button
            type="button"
            className={cn(
              action,
              "shrink-0",
              formOpen && "bg-slate-100 text-slate-800 hover:bg-slate-200",
            )}
            aria-expanded={formOpen}
            aria-controls={`${baseId}-form`}
            disabled={isSubmitting}
            onClick={toggleForm}
          >
            {formOpen ? (
              <X size={17} aria-hidden="true" />
            ) : (
              <PencilLine size={17} aria-hidden="true" />
            )}
            {formOpen ? "Tutup" : "Beri masukan"}
          </button>
        </header>

        <div
          id={`${baseId}-form`}
          hidden={!formOpen}
          className="border-t border-slate-200 py-6 sm:py-8"
        >
          {successMessage ? (
            <div role="status" className="flex flex-wrap items-center gap-4">
              <CheckCircle2
                className="size-7 text-emerald-700"
                aria-hidden="true"
              />
              <h3
                ref={successHeadingRef}
                tabIndex={-1}
                className="min-w-[12rem] flex-1 text-sm font-semibold leading-6 text-slate-800"
              >
                {successMessage}
              </h3>
              <button
                type="button"
                onClick={resetForAnotherEntry}
                className="min-h-11 text-sm font-bold text-red-800 hover:underline"
              >
                Tulis lagi
              </button>
            </div>
          ) : (
            <form
              action="/api/reviews"
              method="POST"
              aria-label="Beri masukan"
              noValidate
              onSubmit={handleSubmit}
            >
              <fieldset
                disabled={isSubmitting}
                className="grid min-w-0 gap-6 text-sm text-slate-800 lg:grid-cols-[minmax(15rem,1fr)_2fr] lg:gap-12"
              >
                <div className="sr-only" aria-hidden="true">
                  <label>
                    Jangan isi kolom ini
                    <input
                      type="text"
                      name="website"
                      value={honeypot}
                      onChange={(e) => setHoneypot(e.target.value)}
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </label>
                </div>
                <div className="space-y-5">
                  <RatingInput
                    rating={rating}
                    firstInputRef={starFirstInputRef}
                    error={errors.rating}
                    onSelect={(value) => {
                      setRating(value);
                      setErrors((prev) => ({ ...prev, rating: undefined }));
                    }}
                  />
                  <fieldset>
                    <legend className="font-semibold">Jenis masukan</legend>
                    <div className="mt-1 flex flex-wrap gap-x-5">
                      {(["ulasan", "saran"] as const).map((value) => (
                        <label
                          key={value}
                          className="flex min-h-10 cursor-pointer items-center gap-2"
                        >
                          <input
                            type="radio"
                            className="size-4"
                            name="feedbackType"
                            value={value}
                            checked={feedbackType === value}
                            onChange={() => setFeedbackType(value)}
                          />
                          {value === "ulasan" ? "Ulasan" : "Saran"}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <label className="block font-semibold">
                    Bagian yang dinilai
                    <select
                      name="category"
                      className={field}
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as ReviewCategory)
                      }
                    >
                      {REVIEW_CATEGORIES.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.shortLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="min-w-0 space-y-5">
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <label
                        className="font-semibold"
                        htmlFor={`${baseId}-comment`}
                      >
                        {isSuggestion ? "Saran Anda" : "Ulasan Anda"}
                      </label>
                      <span className="text-xs text-slate-600 tabular-nums">
                        {comment.length}/800
                      </span>
                    </div>
                    <textarea
                      ref={commentRef}
                      id={`${baseId}-comment`}
                      className={cn(
                        field,
                        "resize-y leading-relaxed",
                        errors.comment && "border-red-700",
                      )}
                      name="comment"
                      rows={4}
                      required
                      minLength={10}
                      maxLength={800}
                      placeholder={
                        isSuggestion
                          ? "Apa yang bisa kami perbaiki?"
                          : "Bagaimana pengalaman Anda di Ruang Baca?"
                      }
                      value={comment}
                      onChange={(e) => {
                        const value = e.target.value;
                        setComment(value);
                        if (errors.comment && !validateCommentText(value))
                          setErrors((prev) => ({
                            ...prev,
                            comment: undefined,
                          }));
                      }}
                      onBlur={() => {
                        if (comment.length)
                          setErrors((prev) => ({
                            ...prev,
                            comment: validateCommentText(comment),
                          }));
                      }}
                      aria-invalid={!!errors.comment}
                      aria-describedby={`${baseId}-comment-hint`}
                    />
                    <p
                      id={`${baseId}-comment-hint`}
                      className={cn(
                        "mt-1.5 text-xs",
                        errors.comment ? "text-red-800" : "text-slate-600",
                      )}
                      aria-live="polite"
                    >
                      {errors.comment || "Minimal 10 karakter"}
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="font-semibold">
                      Status pengunjung
                      <select
                        className={field}
                        name="visitorRole"
                        value={visitorRole}
                        onChange={(e) =>
                          setVisitorRole(e.target.value as VisitorStatus)
                        }
                      >
                        {ALLOWED_VISITOR_ROLES.map((role) => (
                          <option key={role}>{role}</option>
                        ))}
                      </select>
                    </label>
                    <label className="font-semibold">
                      Nama{" "}
                      <span className="font-normal text-slate-600">
                        (opsional)
                      </span>
                      <input
                        type="text"
                        className={field}
                        name="reviewerName"
                        autoComplete="name"
                        placeholder="Kosongkan untuk anonim"
                        maxLength={60}
                        value={reviewerName}
                        onChange={(e) => setReviewerName(e.target.value)}
                      />
                    </label>
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    {isSuggestion ? (
                      <p className="flex items-center gap-2 text-slate-600">
                        <Lock size={16} aria-hidden="true" />
                        Saran hanya dilihat pengelola.
                      </p>
                    ) : (
                      <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          name="privateOnly"
                          className="size-4 shrink-0"
                          checked={privateOnly}
                          onChange={(e) => setPrivateOnly(e.target.checked)}
                        />
                        Kirim hanya ke pengelola
                      </label>
                    )}
                    <button type="submit" className={cn(action, "shrink-0")}>
                      {isSubmitting && (
                        <Loader2
                          className="size-4 motion-safe:animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      {isSubmitting
                        ? "Mengirim…"
                        : isSuggestion
                          ? "Kirim saran"
                          : "Kirim ulasan"}
                    </button>
                  </div>
                  {errors.submit && (
                    <p role="alert" className="text-sm text-red-800">
                      {errors.submit}
                    </p>
                  )}
                </div>
              </fieldset>
            </form>
          )}
        </div>

        {summary.totalCount > 0 && (
          <div className="grid border-t border-slate-200 lg:grid-cols-[2fr_3fr]">
            <div className="py-6 sm:py-8 lg:pr-10 lg:self-start lg:sticky lg:top-24 lg:pt-11">
              <RatingSummary summary={summary} />
            </div>
            <div className="min-w-0 border-t border-slate-200 py-6 sm:py-8 lg:my-8 lg:border-l lg:border-t-0 lg:py-0 lg:pl-10">
              {firstReview ? (
                <div aria-label="Ulasan terpilih" role="region">
                  <FeaturedReviewNote item={firstReview} />
                  {otherReviews.length > 0 && (
                    <>
                      <div hidden={!showAllFeatured} id={`${baseId}-more`}>
                        {otherReviews.map((item) => (
                          <div
                            className="mt-6 border-t border-slate-100 pt-6"
                            key={item.id}
                          >
                            <FeaturedReviewNote item={item} />
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAllFeatured((prev) => !prev)}
                        aria-expanded={showAllFeatured}
                        aria-controls={`${baseId}-more`}
                        className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-red-800 hover:underline"
                      >
                        {showAllFeatured
                          ? "Tampilkan lebih sedikit"
                          : `Lihat ${otherReviews.length} ulasan lainnya`}
                        <ChevronDown
                          className={cn(
                            "size-4",
                            showAllFeatured && "rotate-180",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    </>
                  )}
                </div>
              ) : (
                <div className="flex h-full items-center gap-3 text-sm text-slate-600">
                  <MessageSquareQuote
                    className="size-6 shrink-0 text-red-800"
                    aria-hidden="true"
                  />
                  Belum ada ulasan publik. Anda bisa menulis ulasan pertama.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
