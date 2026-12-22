import { DashboardCatalogContent } from "@/components/dashboard-catalog-content";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { fetchCatalogData } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function DashboardCatalogPage() {
  const { books, theses, error } = await fetchCatalogData();

  return (
    <div className="space-y-6">
      {error ? (
        <Alert className="border-amber-200 bg-amber-50 text-amber-950">
          <AlertTitle>Data belum dapat dimuat</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <DashboardCatalogContent books={books} theses={theses} />
    </div>
  );
}
