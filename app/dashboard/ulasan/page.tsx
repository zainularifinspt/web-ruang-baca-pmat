import { requireStaffRole } from "@/lib/auth-guards";
import { listAllWebsiteReviews } from "@/lib/website-reviews-store";
import { redirect } from "next/navigation";
import { ReviewsManager } from "./reviews-manager";

export const dynamic = "force-dynamic";

export default async function DashboardReviewsPage() {
  const auth = await requireStaffRole(["admin", "dosen", "petugas"]);
  if (!auth.ok) {
    redirect("/login?redirectTo=/dashboard/ulasan");
  }

  const { reviews } = await listAllWebsiteReviews();

  return <ReviewsManager initialReviews={reviews} />;
}
