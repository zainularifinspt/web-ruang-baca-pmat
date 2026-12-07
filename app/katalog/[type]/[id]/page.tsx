import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PublicNav } from "@/components/public-nav";
import { ThesisPdfViewer } from "@/components/thesis-pdf-viewer";
import { EbookPdfViewer } from "@/components/ebook-pdf-viewer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchCollectionById } from "@/lib/supabase";
import { formatDate } from "@/lib/utils";

export const revalidate = 300;

export default async function CollectionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ type: string; id: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { type, id } = await params;
  const item = await fetchCollectionById(type, id, { visibility: "public" });

  if (!item) notFound();

  const isBook = item.type === "book";
  const { page } = await searchParams;
  const pageNumber = typeof page === "string" && /^\d+$/.test(page) ? Number(page) : 0;
  const initialPage = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : undefined;

  return (
    <div className="min-h-screen bg-slate-50">
      <PublicNav chatScope={!isBook ? { kind: "thesis", id: item.id } : undefined} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Button asChild variant="outline" size="sm" className="mb-6 rounded-xl bg-white">
          <Link href="/katalog">
            <ArrowLeft />
            Kembali ke katalog
          </Link>
        </Button>
        <Card className="rounded-3xl border-slate-200 shadow-sm">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{isBook ? "Buku" : "Skripsi"}</Badge>
            </div>
            <CardTitle className="text-xl leading-tight sm:text-2xl">{item.title}</CardTitle>
            {isBook ? <BookCoverBlock coverUrl={item.coverUrl} title={item.title} /> : null}
          </CardHeader>
          <CardContent className="grid gap-5 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <Meta label={isBook ? "Penulis" : "Mahasiswa"} value={isBook ? item.author : item.studentName} />
              <Meta label="Tahun" value={String(item.year)} />
              {isBook ? <Meta label="Kode" value={item.code} /> : null}
              {isBook ? <Meta label="Lokasi" value={item.rackLocation} /> : null}
              {!isBook ? <Meta label="Diinput oleh" value={item.inputBy} /> : null}
              {!isBook ? <Meta label="Tanggal input" value={formatDate(item.createdAt)} /> : null}
            </div>
            {isBook ? (
              <div className="space-y-4">
                <div className="grid gap-3 rounded-2xl border bg-muted/35 p-4 sm:grid-cols-2">
                  <Meta label="Kategori / Mata Kuliah" value={item.category} />
                  <Meta
                    label={item.pdfUrl ? "Akses File" : "Stok"}
                    value={item.pdfUrl ? "Google Drive (Bisa didownload)" : `${item.available} tersedia dari ${item.stock}`}
                  />
                </div>
                {item.pdfUrl ? (
                  <div className="pt-2">
                    <p className="font-semibold text-slate-900 mb-3">Baca e-book</p>
                    <EbookPdfViewer
            collectionId={item.id}
                      pdfUrl={item.pdfUrl}
                      title={item.title}
                      author={item.author}
                      category={item.category}
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border bg-muted/35 p-4">
                <Meta label="Pembimbing 1" value={item.supervisor1} />
                <Meta label="Pembimbing 2" value={item.supervisor2} />
                <div>
                  <p className="font-medium text-foreground">Abstrak</p>
                  <p className="mt-2 leading-6 text-muted-foreground">{item.abstract || "-"}</p>
                </div>
                <div>
                  <p className="font-medium text-foreground">File Skripsi</p>
                  <div className="mt-2">
                    <ThesisPdfViewer
                      key={`${item.id}:${initialPage ?? ""}`}
                      thesisId={item.id}
                      initialPage={initialPage}
                      pdfUrl={item.pdfUrl}
                      pdfR2={item.pdfR2}
                      pdfFilename={item.pdfFilename}
                      studentName={item.studentName}
                    />
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

function BookCoverBlock({ coverUrl, title }: { coverUrl?: string; title: string }) {
  return (
    <div className="w-fit rounded-2xl border bg-white p-3 shadow-sm">
      {coverUrl ? (
        <Image
          src={coverUrl}
          alt={`Cover ${title}`}
          width={144}
          height={208}
          className="h-52 w-36 rounded-xl bg-slate-100 object-cover ring-1 ring-slate-200"
          sizes="144px"
        />
      ) : (
        <div className="flex h-52 w-36 items-center justify-center rounded-xl bg-slate-100 px-3 text-center text-xs font-medium text-slate-500 ring-1 ring-slate-200">
          Cover belum tersedia
        </div>
      )}
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="font-medium text-foreground">{label}:</span>{" "}
      <span className="text-muted-foreground">{value}</span>
    </p>
  );
}
