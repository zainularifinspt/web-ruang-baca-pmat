"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, BookOpen, Globe2, GraduationCap, Search } from "lucide-react";

export function LandingSearchForm() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | "books" | "theses" | "scopus">("all");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedQuery = query.trim();
    const qParam = normalizedQuery ? `q=${encodeURIComponent(normalizedQuery)}` : "";

    if (category === "scopus") {
      router.push(`/scopus${qParam ? `?${qParam}` : ""}`);
    } else if (category === "books") {
      router.push(`/katalog?tab=books${qParam ? `&${qParam}` : ""}`);
    } else if (category === "theses") {
      router.push(`/katalog?tab=theses${qParam ? `&${qParam}` : ""}`);
    } else {
      router.push(`/katalog${qParam ? `?${qParam}` : ""}`);
    }
  }



  return (
    <div className="mx-auto w-full max-w-2xl sm:max-w-3xl">
      <form
        onSubmit={handleSubmit}
        className="group relative rounded-3xl bg-white p-4 sm:p-5.5 text-left shadow-xl shadow-red-950/20 transition-shadow focus-within:ring-2 focus-within:ring-amber-200"
      >
        {/* Top Input Area with Prompt Styling */}
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-red-50/90 border border-red-100/60 text-red-700 mt-0.5 shadow-2xs">
            <Search className="size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="w-full border-0 bg-transparent text-sm sm:text-base md:text-lg font-bold text-slate-900 outline-none placeholder:font-normal placeholder:text-slate-500 pt-1.5"
              placeholder="Cari buku teks, repositori skripsi, publikasi Scopus..."
              aria-label="Cari buku teks, repositori skripsi, publikasi Scopus"
              autoComplete="off"
            />
          </div>
        </div>

        {/* Bottom Toolbar Row (Pitch Style: Category + Prompts on Left, Generate/Search on Right) */}
        <div className="mt-4 sm:mt-5 pt-3.5 border-t border-slate-150/70 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-3">
          {/* Left: Category Selector Tabs */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1 sm:gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={`rounded-full px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                category === "all"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setCategory("books")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                category === "books"
                  ? "bg-red-800 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <BookOpen className="size-3" />
              <span>Buku</span>
            </button>
            <button
              type="button"
              onClick={() => setCategory("theses")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                category === "theses"
                  ? "bg-rose-800 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <GraduationCap className="size-3" />
              <span>Skripsi</span>
            </button>
            <button
              type="button"
              onClick={() => setCategory("scopus")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                category === "scopus"
                  ? "bg-amber-800 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Globe2 className="size-3" />
              <span>Scopus</span>
            </button>
          </div>

          {/* Right: Submit Button (Centered on mobile, right on desktop) */}
          <div className="w-full sm:w-auto flex justify-center">
            <button
              type="submit"
              className="inline-flex h-10 sm:h-11 items-center justify-center gap-1.5 rounded-2xl bg-red-800 hover:bg-red-900 px-7 sm:px-7 text-xs sm:text-sm font-extrabold text-white shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer border-0"
            >
              <span>Cari</span>
              <ArrowUpRight className="size-4 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </form>

      {/* Subtitle Below Card (Pitch style) */}
      <p className="mx-auto mt-6 max-w-2xl text-sm sm:text-base leading-relaxed text-rose-100/95 font-medium text-center drop-shadow-sm">
        Pusat literatur ilmiah, repositori skripsi S1, dan eksplorasi jurnal Scopus bereputasi Jurusan Pendidikan Matematika FKIP Universitas Lambung Mangkurat.
      </p>
    </div>
  );
}
