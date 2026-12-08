import { revalidatePath, revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { requireStaffRole } from "@/lib/auth-guards";
import {
  PRIVATE_NO_STORE_HEADERS,
  PUBLIC_SHORT_CACHE_HEADERS,
} from "@/lib/public-cache";
import {
  buildPublicReviewSummary,
  validateReviewSubmission,
} from "@/lib/website-reviews";
import {
  createWebsiteReview,
  getPublicWebsiteReviewSummary,
  listAllWebsiteReviews,
} from "@/lib/website-reviews-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function readBoundedJson(request: Request, maxBytes = 12_000) {
  if (!request.body) throw new Error("Data formulir kosong.");
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("Ukuran masukan melebihi batas.");
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  return JSON.parse(text);
}

export async function GET(request: NextRequest) {
  const scope = request.nextUrl.searchParams.get("scope");

  if (scope === "admin") {
    const auth = await requireStaffRole(["admin", "dosen", "petugas"]);
    if (!auth.ok) {
      return NextResponse.json(
        { error: auth.message },
        { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }

    const { reviews, source } = await listAllWebsiteReviews();
    return NextResponse.json(
      {
        reviews,
        summary: buildPublicReviewSummary(reviews, 6),
        source,
      },
      { status: 200, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const fresh = request.nextUrl.searchParams.get("fresh") === "1";
  const summary = await getPublicWebsiteReviewSummary();
  return NextResponse.json(
    { summary },
    {
      status: 200,
      headers: fresh ? PRIVATE_NO_STORE_HEADERS : PUBLIC_SHORT_CACHE_HEADERS,
    },
  );
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json(
      { error: "Permintaan lintas domain tidak diizinkan." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json(
      { error: "Format data tidak didukung." },
      { status: 415, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await readBoundedJson(request);
  } catch {
    return NextResponse.json(
      { error: "Masukan tidak valid atau terlalu panjang." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const validated = validateReviewSubmission(rawBody);
  if (!validated.ok) {
    return NextResponse.json(
      { error: validated.error },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  if (validated.value.honeypotTripped) {
    const summary = await getPublicWebsiteReviewSummary();
    return NextResponse.json(
      {
        message: "Terima kasih atas masukan Anda.",
        isPublic: false,
        summary,
      },
      { status: 201, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const networkIp =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local-network";

  const created = await createWebsiteReview(validated.value, networkIp);
  if (!created.ok) {
    return NextResponse.json(
      { error: created.error },
      { status: created.status, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  revalidateTag("public-reviews", "max");
  revalidateTag("public-landing", "max");
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/ulasan");

  const summary = await getPublicWebsiteReviewSummary();
  return NextResponse.json(
    {
      message: created.review.isPublic
        ? "Terima kasih! Ulasan dan penilaian Anda telah diterima serta ditampilkan di beranda."
        : "Terima kasih! Saran dan penilaian Anda telah diteruskan ke dashboard pengelola Ruang Baca.",
      isPublic: created.review.isPublic,
      summary,
    },
    { status: 201, headers: PRIVATE_NO_STORE_HEADERS },
  );
}
