import "server-only";

import { createHash, createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { hasValidSupabaseConfig } from "@/lib/supabase-config";
import type {
  PublicReviewSummary,
  ReviewCategory,
  ReviewFeedbackType,
  ReviewStatus,
  VisitorStatus,
  WebsiteReview,
} from "@/lib/types";
import {
  ALLOWED_FEEDBACK_TYPES,
  ALLOWED_REVIEW_CATEGORIES,
  ALLOWED_REVIEW_STATUSES,
  ALLOWED_VISITOR_ROLES,
  buildPublicReviewSummary,
  type ValidatedReviewSubmission,
} from "@/lib/website-reviews";

const METADATA_BUCKET = "ruang-baca-metadata";
const STORAGE_FILE = "website-reviews.json";
const DAILY_IP_REVIEW_LIMIT = 5;

type StoredReviewRecord = WebsiteReview & {
  ipHash?: string;
};

type StoredReviewFile = {
  reviews: StoredReviewRecord[];
};

const memoryRateLimits = new Map<string, { count: number; day: string }>();

function getMakassarDateKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function hashNetworkIp(network: string | null): string | null {
  if (!network) return null;
  const seed =
    process.env.CHAT_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.DEEPSEEK_API_KEY ||
    "ruang-baca-pmat-reviews";
  const secret = createHash("sha256").update(`reviews:${seed}`).digest("hex");
  return createHmac("sha256", secret).update(network).digest("hex");
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    msg.includes("website_reviews") &&
      (msg.includes("schema cache") ||
        msg.includes("does not exist") ||
        msg.includes("could not find"))
  );
}

function mapDbRowToReview(row: Record<string, unknown>): WebsiteReview {
  const visitorRole = ALLOWED_VISITOR_ROLES.includes(
    row.visitor_role as VisitorStatus,
  )
    ? (row.visitor_role as VisitorStatus)
    : "Mahasiswa";
  const feedbackType = ALLOWED_FEEDBACK_TYPES.includes(
    row.feedback_type as ReviewFeedbackType,
  )
    ? (row.feedback_type as ReviewFeedbackType)
    : "ulasan";
  const category = ALLOWED_REVIEW_CATEGORIES.includes(
    row.category as ReviewCategory,
  )
    ? (row.category as ReviewCategory)
    : "tampilan";
  const status = ALLOWED_REVIEW_STATUSES.includes(row.status as ReviewStatus)
    ? (row.status as ReviewStatus)
    : "baru";

  const createdAt =
    typeof row.created_at === "string"
      ? row.created_at
      : new Date().toISOString();

  return {
    id: String(row.id ?? randomUUID()),
    reviewerName:
      typeof row.reviewer_name === "string" && row.reviewer_name.trim()
        ? row.reviewer_name.trim()
        : "Pengunjung Anonim",
    isAnonymous: Boolean(row.is_anonymous),
    visitorRole,
    rating: Math.min(5, Math.max(1, Number(row.rating) || 5)),
    feedbackType,
    category,
    comment: typeof row.comment === "string" ? row.comment : "",
    isPublic: Boolean(row.is_public),
    status,
    createdAt,
    updatedAt:
      typeof row.updated_at === "string" ? row.updated_at : createdAt,
  };
}

function localFilePath(): string {
  const dir = path.resolve(
    /* turbopackIgnore: true */ process.env.READER_DATA_DIR || ".reader-data",
  );
  return path.join(dir, STORAGE_FILE);
}

async function readLocalFallback(): Promise<StoredReviewRecord[]> {
  try {
    const raw = await readFile(localFilePath(), "utf8");
    const parsed = JSON.parse(raw) as StoredReviewFile;
    return Array.isArray(parsed.reviews) ? parsed.reviews : [];
  } catch {
    return [];
  }
}

async function writeLocalFallback(reviews: StoredReviewRecord[]): Promise<void> {
  const file = localFilePath();
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  await writeFile(tmp, `${JSON.stringify({ reviews }, null, 2)}\n`, {
    mode: 0o600,
  });
  await rename(tmp, file);
}

async function ensureMetadataBucket() {
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.storage.getBucket(METADATA_BUCKET);
  if (!error) return;
  const { error: createError } = await supabase.storage.createBucket(
    METADATA_BUCKET,
    { public: false },
  );
  if (
    createError &&
    !createError.message.toLowerCase().includes("already exists")
  ) {
    throw new Error(createError.message);
  }
}

async function readStorageFallback(): Promise<StoredReviewRecord[] | null> {
  if (!hasValidSupabaseConfig()) return null;
  try {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase.storage
      .from(METADATA_BUCKET)
      .download(STORAGE_FILE);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes("not found") || msg.includes("object not found") || msg.includes("bucket")) {
        return [];
      }
      return null;
    }
    if (!data) return [];
    const parsed = JSON.parse(await data.text()) as StoredReviewFile;
    return Array.isArray(parsed.reviews) ? parsed.reviews : [];
  } catch {
    return null;
  }
}

async function writeStorageFallback(reviews: StoredReviewRecord[]): Promise<boolean> {
  if (!hasValidSupabaseConfig()) return false;
  try {
    await ensureMetadataBucket();
    const supabase = createSupabaseAdminClient();
    const body = new Blob([`${JSON.stringify({ reviews }, null, 2)}\n`], {
      type: "application/json",
    });
    const { error } = await supabase.storage
      .from(METADATA_BUCKET)
      .upload(STORAGE_FILE, body, {
        contentType: "application/json",
        upsert: true,
      });
    return !error;
  } catch {
    return false;
  }
}

function stripInternalFields(record: StoredReviewRecord): WebsiteReview {
  const { ipHash: _unused, ...publicRecord } = record;
  void _unused;
  return publicRecord;
}

export async function listAllWebsiteReviews(): Promise<{
  reviews: WebsiteReview[];
  source: "database" | "storage" | "local";
}> {
  if (hasValidSupabaseConfig()) {
    try {
      const supabase = createSupabaseAdminClient();
      const { data, error } = await supabase
        .from("website_reviews")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);

      if (!error && Array.isArray(data)) {
        return {
          reviews: data.map((row) =>
            mapDbRowToReview(row as Record<string, unknown>),
          ),
          source: "database",
        };
      }

      if (isMissingTableError(error)) {
        const storageItems = await readStorageFallback();
        if (storageItems !== null) {
          return {
            reviews: storageItems
              .map(stripInternalFields)
              .sort(
                (a, b) =>
                  Date.parse(b.createdAt || "") - Date.parse(a.createdAt || ""),
              ),
            source: "storage",
          };
        }
      }
    } catch {
      // Fall back to local file when offline or unreachable
    }
  }

  const localItems = await readLocalFallback();
  return {
    reviews: localItems
      .map(stripInternalFields)
      .sort(
        (a, b) => Date.parse(b.createdAt || "") - Date.parse(a.createdAt || ""),
      ),
    source: "local",
  };
}

export async function getPublicWebsiteReviewSummary(): Promise<PublicReviewSummary> {
  const { reviews } = await listAllWebsiteReviews();
  return buildPublicReviewSummary(reviews, 6);
}

function checkMemoryIpLimit(ipHash: string | null, day: string): boolean {
  if (!ipHash) return true;
  for (const [key, val] of memoryRateLimits.entries()) {
    if (val.day !== day) memoryRateLimits.delete(key);
  }
  const current = memoryRateLimits.get(ipHash);
  if (current && current.day === day && current.count >= DAILY_IP_REVIEW_LIMIT) {
    return false;
  }
  return true;
}

function recordMemoryIpUsage(ipHash: string | null, day: string) {
  if (!ipHash) return;
  const current = memoryRateLimits.get(ipHash);
  const nextCount = current && current.day === day ? current.count + 1 : 1;
  memoryRateLimits.set(ipHash, { count: nextCount, day });
}

export async function createWebsiteReview(
  input: ValidatedReviewSubmission,
  networkIp: string | null,
): Promise<
  | { ok: true; review: WebsiteReview }
  | { ok: false; status: number; error: string }
> {
  const now = new Date();
  const isoNow = now.toISOString();
  const today = getMakassarDateKey(now);
  const ipHash = hashNetworkIp(networkIp);

  if (!checkMemoryIpLimit(ipHash, today)) {
    return {
      ok: false,
      status: 429,
      error:
        "Batas pengiriman ulasan hari ini dari jaringan Anda telah tercapai (maksimal 5 masukan per hari).",
    };
  }

  const newRecord: StoredReviewRecord = {
    id: randomUUID(),
    reviewerName: input.reviewerName,
    isAnonymous: input.isAnonymous,
    visitorRole: input.visitorRole,
    rating: input.rating,
    feedbackType: input.feedbackType,
    category: input.category,
    comment: input.comment,
    isPublic: input.isPublic,
    status: "baru",
    createdAt: isoNow,
    updatedAt: isoNow,
    ...(ipHash ? { ipHash } : {}),
  };

  if (hasValidSupabaseConfig()) {
    try {
      const supabase = createSupabaseAdminClient();

      if (ipHash) {
        const dayStart = new Date(`${today}T00:00:00+08:00`).toISOString();
        const { count, error: countErr } = await supabase
          .from("website_reviews")
          .select("id", { count: "exact", head: true })
          .eq("ip_hash", ipHash)
          .gte("created_at", dayStart);

        if (!countErr && (count ?? 0) >= DAILY_IP_REVIEW_LIMIT) {
          return {
            ok: false,
            status: 429,
            error:
              "Batas pengiriman ulasan hari ini dari jaringan Anda telah tercapai (maksimal 5 masukan per hari).",
          };
        }
      }

      const { data, error } = await supabase
        .from("website_reviews")
        .insert({
          id: newRecord.id,
          reviewer_name: newRecord.reviewerName,
          is_anonymous: newRecord.isAnonymous,
          visitor_role: newRecord.visitorRole,
          rating: newRecord.rating,
          feedback_type: newRecord.feedbackType,
          category: newRecord.category,
          comment: newRecord.comment,
          is_public: newRecord.isPublic,
          status: newRecord.status,
          ip_hash: ipHash,
          created_at: isoNow,
          updated_at: isoNow,
        })
        .select("*")
        .single();

      if (!error && data) {
        recordMemoryIpUsage(ipHash, today);
        return {
          ok: true,
          review: mapDbRowToReview(data as Record<string, unknown>),
        };
      }

      if (isMissingTableError(error)) {
        const existing = await readStorageFallback();
        if (existing !== null) {
          if (ipHash) {
            const todayCount = existing.filter(
              (item) =>
                item.ipHash === ipHash &&
                getMakassarDateKey(new Date(item.createdAt)) === today,
            ).length;
            if (todayCount >= DAILY_IP_REVIEW_LIMIT) {
              return {
                ok: false,
                status: 429,
                error:
                  "Batas pengiriman ulasan hari ini dari jaringan Anda telah tercapai (maksimal 5 masukan per hari).",
              };
            }
          }
          const updated = [newRecord, ...existing].slice(0, 1000);
          if (await writeStorageFallback(updated)) {
            recordMemoryIpUsage(ipHash, today);
            return { ok: true, review: stripInternalFields(newRecord) };
          }
        }
      }
    } catch {
      // Fall back to local file
    }
  }

  const localExisting = await readLocalFallback();
  if (ipHash) {
    const todayCount = localExisting.filter(
      (item) =>
        item.ipHash === ipHash &&
        getMakassarDateKey(new Date(item.createdAt)) === today,
    ).length;
    if (todayCount >= DAILY_IP_REVIEW_LIMIT) {
      return {
        ok: false,
        status: 429,
        error:
          "Batas pengiriman ulasan hari ini dari jaringan Anda telah tercapai (maksimal 5 masukan per hari).",
      };
    }
  }
  await writeLocalFallback([newRecord, ...localExisting].slice(0, 1000));
  recordMemoryIpUsage(ipHash, today);
  return { ok: true, review: stripInternalFields(newRecord) };
}

export async function updateWebsiteReview(
  id: string,
  patch: {
    isPublic?: boolean;
    status?: ReviewStatus;
  },
): Promise<{ ok: true; review: WebsiteReview } | { ok: false; error: string }> {
  const isoNow = new Date().toISOString();

  if (hasValidSupabaseConfig()) {
    try {
      const supabase = createSupabaseAdminClient();
      const dbPatch: Record<string, unknown> = { updated_at: isoNow };
      if (typeof patch.isPublic === "boolean") dbPatch.is_public = patch.isPublic;
      if (patch.status && ALLOWED_REVIEW_STATUSES.includes(patch.status)) {
        dbPatch.status = patch.status;
      }

      const { data, error } = await supabase
        .from("website_reviews")
        .update(dbPatch)
        .eq("id", id)
        .select("*")
        .maybeSingle();

      if (!error && data) {
        return {
          ok: true,
          review: mapDbRowToReview(data as Record<string, unknown>),
        };
      }

      if (isMissingTableError(error)) {
        const existing = await readStorageFallback();
        if (existing !== null) {
          const idx = existing.findIndex((item) => item.id === id);
          if (idx < 0) return { ok: false, error: "Ulasan tidak ditemukan." };
          const updatedItem: StoredReviewRecord = {
            ...existing[idx],
            ...(typeof patch.isPublic === "boolean"
              ? { isPublic: patch.isPublic }
              : {}),
            ...(patch.status && ALLOWED_REVIEW_STATUSES.includes(patch.status)
              ? { status: patch.status }
              : {}),
            updatedAt: isoNow,
          };
          const next = [...existing];
          next[idx] = updatedItem;
          if (await writeStorageFallback(next)) {
            return { ok: true, review: stripInternalFields(updatedItem) };
          }
        }
      }
    } catch {
      // Fall back to local file
    }
  }

  const localExisting = await readLocalFallback();
  const idx = localExisting.findIndex((item) => item.id === id);
  if (idx < 0) return { ok: false, error: "Ulasan tidak ditemukan." };
  const updatedItem: StoredReviewRecord = {
    ...localExisting[idx],
    ...(typeof patch.isPublic === "boolean" ? { isPublic: patch.isPublic } : {}),
    ...(patch.status && ALLOWED_REVIEW_STATUSES.includes(patch.status)
      ? { status: patch.status }
      : {}),
    updatedAt: isoNow,
  };
  const next = [...localExisting];
  next[idx] = updatedItem;
  await writeLocalFallback(next);
  return { ok: true, review: stripInternalFields(updatedItem) };
}

export async function deleteWebsiteReview(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (hasValidSupabaseConfig()) {
    try {
      const supabase = createSupabaseAdminClient();
      const { error } = await supabase
        .from("website_reviews")
        .delete()
        .eq("id", id);

      if (!error) return { ok: true };

      if (isMissingTableError(error)) {
        const existing = await readStorageFallback();
        if (existing !== null) {
          const next = existing.filter((item) => item.id !== id);
          if (next.length === existing.length) {
            return { ok: false, error: "Ulasan tidak ditemukan." };
          }
          if (await writeStorageFallback(next)) {
            return { ok: true };
          }
        }
      }
    } catch {
      // Fall back to local file
    }
  }

  const localExisting = await readLocalFallback();
  const next = localExisting.filter((item) => item.id !== id);
  if (next.length === localExisting.length) {
    return { ok: false, error: "Ulasan tidak ditemukan." };
  }
  await writeLocalFallback(next);
  return { ok: true };
}
