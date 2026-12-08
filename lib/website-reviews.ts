import type {
  PublicReviewItem,
  PublicReviewSummary,
  ReviewCategory,
  ReviewFeedbackType,
  ReviewStatus,
  VisitorStatus,
  WebsiteReview,
} from "@/lib/types";

export const REVIEW_CATEGORIES: ReadonlyArray<{
  value: ReviewCategory;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: "katalog",
    label: "Katalog Buku & Skripsi",
    shortLabel: "Katalog",
    description: "Pencarian koleksi, filter, dan kelengkapan informasi",
  },
  {
    value: "flipbook",
    label: "Flipbook & Pembaca PDF",
    shortLabel: "Flipbook & PDF",
    description: "Pengalaman membaca e-book dan repositori skripsi",
  },
  {
    value: "chatbot",
    label: "Asisten AI Tama",
    shortLabel: "AI Tama",
    description: "Ketepatan jawaban dan rujukan koleksi Ruang Baca",
  },
  {
    value: "tampilan",
    label: "Tampilan & Navigasi Web",
    shortLabel: "Tampilan Web",
    description: "Kecepatan akses, tata letak, dan kemudahan di ponsel/laptop",
  },
  {
    value: "layanan",
    label: "Layanan Ruang Baca",
    shortLabel: "Layanan",
    description: "Presensi mandiri, Scopus Hub, dan fasilitas umum",
  },
];

export const REVIEW_CATEGORY_LABELS: Record<ReviewCategory, string> = {
  katalog: "Katalog Buku & Skripsi",
  flipbook: "Flipbook & Pembaca PDF",
  chatbot: "Asisten AI Tama",
  tampilan: "Tampilan & Navigasi Web",
  layanan: "Layanan Ruang Baca",
};

export const REVIEW_CATEGORY_SHORT_LABELS: Record<ReviewCategory, string> = {
  katalog: "Katalog",
  flipbook: "Flipbook & PDF",
  chatbot: "AI Tama",
  tampilan: "Tampilan Web",
  layanan: "Layanan",
};

export const REVIEW_RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "Perlu banyak perbaikan",
  2: "Kurang memuaskan",
  3: "Cukup baik",
  4: "Sangat membantu",
  5: "Luar biasa memuaskan",
};

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  baru: "Baru",
  ditinjau: "Ditinjau",
  selesai: "Selesai",
};

export const REVIEW_FEEDBACK_TYPE_LABELS: Record<ReviewFeedbackType, string> = {
  ulasan: "Ulasan Pengalaman",
  saran: "Saran & Perbaikan",
};

export const ALLOWED_VISITOR_ROLES: readonly VisitorStatus[] = [
  "Mahasiswa",
  "Dosen",
  "Umum",
];

export const ALLOWED_REVIEW_CATEGORIES: readonly ReviewCategory[] = [
  "katalog",
  "flipbook",
  "chatbot",
  "tampilan",
  "layanan",
];

export const ALLOWED_FEEDBACK_TYPES: readonly ReviewFeedbackType[] = [
  "ulasan",
  "saran",
];

export const ALLOWED_REVIEW_STATUSES: readonly ReviewStatus[] = [
  "baru",
  "ditinjau",
  "selesai",
];

export type ValidatedReviewSubmission = {
  reviewerName: string;
  isAnonymous: boolean;
  visitorRole: VisitorStatus;
  rating: 1 | 2 | 3 | 4 | 5;
  feedbackType: ReviewFeedbackType;
  category: ReviewCategory;
  comment: string;
  isPublic: boolean;
  honeypotTripped: boolean;
};

function sanitizeSingleLine(raw: string, maxLength: number): string {
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function sanitizeMultilineComment(raw: string, maxLength: number): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
}

export function hasSuspiciousSpamContent(value: string): boolean {
  return /https?:\/\/|www\.[a-z0-9-]+|bit\.ly|t\.me\/|wa\.me\//i.test(value);
}

export function validateReviewSubmission(
  payload: unknown,
):
  | { ok: true; value: ValidatedReviewSubmission }
  | { ok: false; error: string } {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, error: "Data ulasan tidak valid." };
  }

  const body = payload as Record<string, unknown>;

  const honeypot =
    typeof body.website === "string" ? body.website.trim() : "";
  if (honeypot.length > 0) {
    return {
      ok: true,
      value: {
        reviewerName: "Pengunjung Anonim",
        isAnonymous: true,
        visitorRole: "Umum",
        rating: 5,
        feedbackType: "saran",
        category: "tampilan",
        comment: "Terima kasih atas kunjungan Anda.",
        isPublic: false,
        honeypotTripped: true,
      },
    };
  }

  const ratingNum = Number(body.rating);
  if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    return {
      ok: false,
      error: "Pilih penilaian bintang antara 1 sampai 5 terlebih dahulu.",
    };
  }
  const rating = ratingNum as 1 | 2 | 3 | 4 | 5;

  const rawRole =
    typeof body.visitorRole === "string" ? body.visitorRole.trim() : "Mahasiswa";
  const visitorRole = ALLOWED_VISITOR_ROLES.includes(rawRole as VisitorStatus)
    ? (rawRole as VisitorStatus)
    : null;
  if (!visitorRole) {
    return { ok: false, error: "Status pengunjung tidak dikenali." };
  }

  const rawType =
    typeof body.feedbackType === "string" ? body.feedbackType.trim() : "ulasan";
  const feedbackType = ALLOWED_FEEDBACK_TYPES.includes(
    rawType as ReviewFeedbackType,
  )
    ? (rawType as ReviewFeedbackType)
    : null;
  if (!feedbackType) {
    return { ok: false, error: "Jenis masukan tidak valid." };
  }

  const rawCategory =
    typeof body.category === "string" ? body.category.trim() : "tampilan";
  const category = ALLOWED_REVIEW_CATEGORIES.includes(
    rawCategory as ReviewCategory,
  )
    ? (rawCategory as ReviewCategory)
    : null;
  if (!category) {
    return { ok: false, error: "Topik bahasan tidak valid." };
  }

  const cleanedName =
    typeof body.reviewerName === "string"
      ? sanitizeSingleLine(body.reviewerName, 60)
      : "";
  const isAnonymous = cleanedName.length === 0;
  const reviewerName = isAnonymous ? "Pengunjung Anonim" : cleanedName;

  const rawComment = typeof body.comment === "string" ? body.comment : "";
  const comment = sanitizeMultilineComment(rawComment, 800);
  if (comment.length < 10) {
    return {
      ok: false,
      error: "Tuliskan ulasan atau saran perbaikan minimal 10 karakter.",
    };
  }

  const privateOnly = body.privateOnly === true;
  const containsSpamLinks =
    hasSuspiciousSpamContent(comment) || hasSuspiciousSpamContent(reviewerName);

  // Improvement suggestions, low-star bug reports, explicit private notes, and link-containing posts
  // always go privately to the admin dashboard until an admin explicitly publishes them.
  const isPublic =
    !privateOnly &&
    !containsSpamLinks &&
    feedbackType === "ulasan" &&
    rating >= 4;

  return {
    ok: true,
    value: {
      reviewerName,
      isAnonymous,
      visitorRole,
      rating,
      feedbackType,
      category,
      comment,
      isPublic,
      honeypotTripped: false,
    },
  };
}

export function buildPublicReviewSummary(
  reviews: WebsiteReview[],
  featuredLimit = 6,
): PublicReviewSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  const categoryCounts: Record<ReviewCategory, number> = {
    katalog: 0,
    flipbook: 0,
    chatbot: 0,
    tampilan: 0,
    layanan: 0,
  };

  let sum = 0;
  let validCount = 0;

  for (const item of reviews) {
    const r = Math.min(5, Math.max(1, Math.round(item.rating))) as
      | 1
      | 2
      | 3
      | 4
      | 5;
    distribution[r] += 1;
    if (item.category in categoryCounts) {
      categoryCounts[item.category] += 1;
    }
    sum += r;
    validCount += 1;
  }

  const averageRating =
    validCount > 0 ? Math.round((sum / validCount) * 10) / 10 : 0;

  const featuredReviews: PublicReviewItem[] = [...reviews]
    .filter((item) => item.isPublic)
    .sort(
      (a, b) =>
        Date.parse(b.createdAt || "") - Date.parse(a.createdAt || ""),
    )
    .slice(0, featuredLimit)
    .map((item) => ({
      id: item.id,
      reviewerName: item.isAnonymous ? "Pengunjung Anonim" : item.reviewerName,
      visitorRole: item.visitorRole,
      rating: item.rating,
      category: item.category,
      comment: item.comment,
      createdAt: item.createdAt,
    }));

  return {
    totalCount: validCount,
    averageRating,
    distribution,
    categoryCounts,
    featuredReviews,
  };
}
