import { revalidatePath, revalidateTag } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";
import { requireStaffRole } from "@/lib/auth-guards";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/public-cache";
import type { ReviewStatus } from "@/lib/types";
import { ALLOWED_REVIEW_STATUSES } from "@/lib/website-reviews";
import {
  deleteWebsiteReview,
  updateWebsiteReview,
} from "@/lib/website-reviews-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function revalidateReviewRoutes() {
  revalidateTag("public-reviews", "max");
  revalidateTag("public-landing", "max");
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/ulasan");
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json(
      { error: "Permintaan tidak diizinkan." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const auth = await requireStaffRole(["admin", "petugas"]);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.message },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const { id } = await params;
  if (!id || id.length > 120) {
    return NextResponse.json(
      { error: "Identitas ulasan tidak valid." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Format pembaruan tidak valid." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  if (typeof body.isPublic === "boolean" && auth.role !== "admin") {
    return NextResponse.json(
      { error: "Hanya admin yang dapat mengatur visibilitas ulasan di beranda." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const patch: { isPublic?: boolean; status?: ReviewStatus } = {};
  if (typeof body.isPublic === "boolean") {
    patch.isPublic = body.isPublic;
  }
  if (typeof body.status === "string") {
    if (!ALLOWED_REVIEW_STATUSES.includes(body.status as ReviewStatus)) {
      return NextResponse.json(
        { error: "Status tindak lanjut tidak valid." },
        { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
      );
    }
    patch.status = body.status as ReviewStatus;
  }

  if (patch.isPublic === undefined && patch.status === undefined) {
    return NextResponse.json(
      { error: "Tidak ada perubahan yang dikirim." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const result = await updateWebsiteReview(id, patch);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  revalidateReviewRoutes();
  return NextResponse.json(
    { review: result.review },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS },
  );
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json(
      { error: "Permintaan tidak diizinkan." },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const auth = await requireStaffRole(["admin"]);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.message },
      { status: 403, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const { id } = await params;
  if (!id || id.length > 120) {
    return NextResponse.json(
      { error: "Identitas ulasan tidak valid." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  const result = await deleteWebsiteReview(id);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: 404, headers: PRIVATE_NO_STORE_HEADERS },
    );
  }

  revalidateReviewRoutes();
  return NextResponse.json(
    { ok: true },
    { status: 200, headers: PRIVATE_NO_STORE_HEADERS },
  );
}
