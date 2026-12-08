import Link from "next/link";
import Image from "next/image";
import { Suspense, type ComponentType } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  Building2,
  Clock3,
  Globe2,
  GraduationCap,
  LibraryBig,
  Mail,
  MapPin,
  ScanLine,
  Users,
} from "lucide-react";
import { JournalShowcase } from "@/components/journal-showcase";
import { LandingBodyBackdrop } from "@/components/landing-body-backdrop";
import { LandingSearchForm } from "@/components/landing-search-form";
import { MathGeometricBackdrop } from "@/components/math-geometric-backdrop";
import { PublicNav } from "@/components/public-nav";
import { VisitorFeedbackSection } from "@/components/visitor-feedback-section";
import { WebsiteVisitorStat } from "@/components/website-visitor-stat";
import {
  fetchPublicLandingStats,
  fetchPublicReviewSummary,
  fetchPublicVisitorRows,
} from "@/lib/public-cache";

const RealtimeVisitorChart = dynamic(
  () => import("@/components/realtime-visitor-chart").then((mod) => mod.RealtimeVisitorChart),
  {
    loading: () => <VisitorChartSkeleton />,
  }
);

export const revalidate = 300;

export default function HomePage() {
  return (
    <div className="min-h-screen apple-mesh-body text-slate-900 antialiased">
      <PublicNav />
      <main className="relative overflow-hidden">
        {/* Pitch-Style Glowing Red Hero with extended fade to transparent */}
        <section className="relative overflow-hidden text-white pb-36 pt-10 sm:pb-44 sm:pt-16 lg:pb-52 lg:pt-20">
          <PitchHeroBackdrop />

          <div className="relative z-10 mx-auto max-w-5xl px-4 text-center sm:px-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/40 bg-rose-950/70 px-4 py-1.5 text-xs font-bold text-rose-100 shadow-md backdrop-blur-md mb-6 sm:mb-8">
              <Image src="/ulm-logo.png" alt="Logo Universitas Lambung Mangkurat" width={18} height={18} className="size-4 object-contain drop-shadow-xs" />
              <span>Jurusan Pendidikan Matematika FKIP ULM</span>
            </div>

            <h1 className="mx-auto max-w-5xl text-4xl font-black tracking-[-0.04em] sm:text-6xl md:text-7xl lg:text-[5.5rem] leading-[1.18] sm:leading-[1.14] lg:leading-[1.18] drop-shadow-[0_6px_28px_rgba(0,0,0,0.75)]">
              <span className="hero-title-gradient block sm:inline-block">
                Ruang Baca
                <br />
                Pendidikan Matematika
              </span>
            </h1>

            {/* Interactive Pitch-Style Prompt Search Card */}
            <div className="mt-8 sm:mt-11">
              <LandingSearchForm />
            </div>
          </div>
        </section>


        {/* Lower Landing Page Section with Mathematical Graphic Backdrop */}
        <div className="relative">
          <LandingBodyBackdrop />

          {/* Quick Navigation Apple Bento Cards */}
          <section className="relative mx-auto -mt-20 sm:-mt-24 max-w-6xl px-4 pb-8 sm:px-6 sm:pb-12 z-20">
            <h2 className="sr-only">Layanan dan Katalog Utama Ruang Baca</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Katalog Buku & E-Book Button */}
              <Link
                href="/katalog?tab=books"
                className="group apple-bento-card p-5.5 flex flex-col justify-between overflow-hidden"
              >
                <div className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-red-500/10 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-red-500 via-red-600 to-rose-700 text-white shadow-md shadow-red-500/25 group-hover:scale-105 transition-transform">
                      <BookOpen className="size-5" />
                    </div>
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-800 border border-red-200/60 shadow-2xs">
                      E-Book &amp; Cetak
                    </span>
                  </div>
                  <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-red-700 transition-colors">
                    Katalog Buku
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-650">
                    Akses buku teks perkuliahan, modul ajar, dan koleksi e-book digital.
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-red-700 group-hover:text-red-800">
                  <span>Buka Katalog Buku</span>
                  <span className="transition-transform group-hover:translate-x-1 text-base leading-none">→</span>
                </div>
              </Link>

              {/* Katalog Skripsi Button */}
              <Link
                href="/katalog?tab=theses"
                className="group apple-bento-card p-5.5 flex flex-col justify-between overflow-hidden"
              >
                <div className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-rose-500/10 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-600 via-rose-700 to-red-900 text-white shadow-md shadow-rose-600/25 group-hover:scale-105 transition-transform">
                      <GraduationCap className="size-5" />
                    </div>
                    <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-800 border border-rose-200/60 shadow-2xs">
                      Tugas Akhir S1
                    </span>
                  </div>
                  <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-rose-700 transition-colors">
                    Katalog Skripsi
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-650">
                    Koleksi repositori skripsi dan riset mahasiswa Pendidikan Matematika.
                  </p>
                </div>
                <div className="relative z-10 mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-rose-700 group-hover:text-rose-800">
                  <span>Telusuri Skripsi</span>
                  <span className="transition-transform group-hover:translate-x-1 text-base leading-none">→</span>
                </div>
              </Link>

              {/* Pencarian Scopus Button */}
              <Link
                href="/scopus"
                className="group apple-bento-card p-5.5 flex flex-col justify-between overflow-hidden"
              >
                <div className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-orange-500/10 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-red-600 via-orange-600 to-amber-700 text-white shadow-md shadow-orange-600/25 group-hover:scale-105 transition-transform">
                      <Globe2 className="size-5" />
                    </div>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 border border-amber-200/60 shadow-2xs">
                      Elsevier Scopus®
                    </span>
                  </div>
                  <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-red-700 transition-colors">
                    Pencarian Scopus
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-650">
                    Eksplorasi publikasi jurnal internasional bereputasi Q1–Q4 &amp; sitasi riset.
                  </p>
                </div>
                <div className="relative z-10 mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-red-700 group-hover:text-red-800">
                  <span>Buka Scopus Hub</span>
                  <span className="transition-transform group-hover:translate-x-1 text-base leading-none">→</span>
                </div>
              </Link>

              {/* Presensi Button */}
              <Link
                href="/presensi"
                className="group apple-bento-card p-5.5 flex flex-col justify-between overflow-hidden"
              >
                <div className="pointer-events-none absolute -right-12 -top-12 size-36 rounded-full bg-red-500/10 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 via-red-600 to-red-800 text-white shadow-md shadow-red-600/25 group-hover:scale-105 transition-transform">
                      <ScanLine className="size-5" />
                    </div>
                    <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-800 border border-red-200/60 shadow-2xs">
                      Presensi Mandiri
                    </span>
                  </div>
                  <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-red-700 transition-colors">
                    Presensi Pengunjung
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-650">
                    Pencatatan kunjungan mandiri mahasiswa, dosen, dan tamu ruang baca.
                  </p>
                </div>
                <div className="relative z-10 mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-red-700 group-hover:text-red-800">
                  <span>Catat Presensi</span>
                  <span className="transition-transform group-hover:translate-x-1 text-base leading-none">→</span>
                </div>
              </Link>
            </div>
          </section>

          {/* Showcase Jurnal Prodi Pendidikan Matematika */}
          <JournalShowcase />

          {/* Grafik Pengunjung (Async Streaming) */}
          <section className="relative mx-auto max-w-6xl px-4 py-4 sm:px-6">
            <Suspense fallback={<VisitorChartSkeleton />}>
              <VisitorChartSection />
            </Suspense>
          </section>

          {/* Statistik Publik (Async Streaming) */}
          <Suspense fallback={<StatsSkeleton />}>
            <StatsSection />
          </Suspense>

          {/* Ulasan, Rating & Saran Perbaikan Pengunjung (Async Streaming) */}
          <Suspense fallback={<FeedbackSectionSkeleton />}>
            <FeedbackShowcaseSection />
          </Suspense>
        </div>
      </main>
      <Footer />
    </div>
  );
}

async function VisitorChartSection() {
  const visitorRows = await fetchPublicVisitorRows();
  return <RealtimeVisitorChart initialRows={visitorRows} />;
}

function VisitorChartSkeleton() {
  return (
    <div className="apple-bento-card p-6 sm:p-8 lg:p-10">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 animate-pulse rounded-xl bg-slate-200/60" />
          <div className="h-4 w-72 animate-pulse rounded-lg bg-slate-100/60" />
        </div>
        <div className="h-8 w-24 animate-pulse rounded-full bg-slate-200/50" />
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100/60" />
        ))}
      </div>
      <div className="mt-6 h-72 sm:h-96 animate-pulse rounded-3xl bg-slate-100/40" />
    </div>
  );
}

async function StatsSection() {
  const stats = await fetchPublicLandingStats();

  return (
    <section className="relative mx-auto grid max-w-6xl gap-4 px-4 pb-16 pt-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 z-10" aria-label="Statistik Koleksi &amp; Pengunjung">
      <StatTile icon={BookOpen} label="Total Buku" value={stats.bookCount} description="Koleksi buku terdata" />
      <StatTile icon={GraduationCap} label="Total Skripsi" value={stats.thesisCount} description="Koleksi skripsi terdata" />
      <StatTile icon={Users} label="Total Petugas" value={stats.staffCount} description="Pengelola ruang baca" />
      <WebsiteVisitorStat initialCount={stats.todayWebsiteVisits} />
    </section>
  );
}

function StatsSkeleton() {
  return (
    <section className="relative mx-auto grid max-w-6xl gap-4 px-4 pb-16 pt-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 z-10" aria-label="Statistik Koleksi &amp; Pengunjung">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="apple-bento-card flex items-center gap-4 p-5 h-24 bg-white/70 animate-pulse">
          <div className="size-12 rounded-2xl bg-slate-200/60" />
          <div className="space-y-2 flex-1">
            <div className="h-6 w-20 bg-slate-200/70 rounded" />
            <div className="h-3.5 w-28 bg-slate-100/70 rounded" />
          </div>
        </div>
      ))}
    </section>
  );
}


async function FeedbackShowcaseSection() {
  const summary = await fetchPublicReviewSummary();
  return <VisitorFeedbackSection initialSummary={summary} />;
}

function FeedbackSectionSkeleton() {
  return (
    <section className="relative mx-auto max-w-6xl px-4 pb-20 pt-6 sm:px-6 z-10">
      <div className="mb-8 space-y-2">
        <div className="h-8 w-72 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded-lg bg-slate-100/80" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,1.18fr)]">
        <div className="feedback-glass-surface h-80 animate-pulse p-6" />
        <div className="feedback-glass-surface h-[30rem] animate-pulse p-6" />
      </div>
    </section>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  description,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number | string;
  description: string;
}) {
  return (
    <div className="apple-bento-card flex items-center gap-4 p-5 transition-all">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-red-500/10 via-rose-500/15 to-red-500/5 text-red-700 border border-red-200/60 shadow-2xs">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 text-left">
        <span className="block text-2xl font-bold tracking-tight text-slate-900 tabular-nums">{value}</span>
        <span className="block text-xs font-semibold text-slate-700">{label}</span>
        <span className="mt-0.5 block text-xs text-slate-600">{description}</span>
      </span>
    </div>
  );
}

function PitchHeroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      {/* Background red layer that fades smoothly to full transparency at the bottom */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden hero-fade-to-transparent pitch-red-hero bg-[#0b0103]">
        {/* Central Radiant Aurora Glow (Pitch Style) */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[800px] w-[1200px] rounded-full bg-gradient-to-b from-rose-500/40 via-red-600/30 to-transparent blur-3xl transform-gpu" />
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[600px] w-[1000px] rounded-full bg-rose-600/25 blur-3xl transform-gpu" />
        <div className="absolute -top-20 -right-20 h-96 w-96 rounded-full bg-rose-500/25 blur-3xl transform-gpu" />
        <div className="absolute -bottom-20 -left-20 h-96 w-96 rounded-full bg-red-600/30 blur-3xl transform-gpu" />
      </div>

      {/* 3D Mathematical Geometric Shapes & Floating Glyphs */}
      <MathGeometricBackdrop />
    </div>
  );
}

function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-400 border-t border-slate-800">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-16 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-slate-800 border border-slate-700 text-white shadow-xs">
              <LibraryBig className="size-5" />
            </span>
            <div>
              <p className="font-bold text-white tracking-tight">Ruang Baca PMat</p>
              <p className="text-xs text-slate-400">Pendidikan Matematika FKIP ULM</p>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-400">
            Sistem informasi perpustakaan digital untuk katalog buku, repositori skripsi, jurnal ilmiah, dan layanan ruang baca Jurusan Pendidikan Matematika Universitas Lambung Mangkurat.
          </p>
        </div>
        <FooterColumn
          title="Navigasi"
          links={[
            ["Katalog Buku", "/katalog?tab=books"],
            ["Katalog Skripsi", "/katalog?tab=theses"],
            ["Pencarian Scopus", "/scopus"],
            ["Presensi Pengunjung", "/presensi"],
            ["Ulasan & Saran", "/#ulasan"],
            ["Login Admin", "/login?redirectTo=/dashboard"],
          ]}
        />
        <div className="space-y-4">
          <h3 className="font-semibold text-white text-sm tracking-tight">Informasi Ruang Baca</h3>
          <div className="grid gap-2.5 text-xs text-slate-400">
            <p className="flex gap-2 items-center"><Clock3 className="size-3.5 text-amber-400" /> <span>Senin - Jumat, 08.00 - 16.00 WITA</span></p>
            <p className="flex gap-2">
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
              <span className="leading-relaxed">Gedung Pendidikan Matematika FKIP ULM, Jl. Brigjen H. Hasan Basry, Banjarmasin</span>
            </p>
            <p className="flex gap-2 items-center"><Mail className="size-3.5 text-amber-400" /> <span>edu.mat@ulm.ac.id</span></p>
          </div>
        </div>
        <div className="space-y-4">
          <h3 className="font-semibold text-white text-sm tracking-tight">Institusi</h3>
          <div className="rounded-xl bg-slate-800/60 border border-slate-750 p-4 text-xs leading-relaxed text-slate-400">
            <div className="mb-3 flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-white p-1 shadow-xs">
                <Image src="/ulm-logo.png" alt="Logo Universitas Lambung Mangkurat" width={24} height={24} className="size-5 object-contain" />
              </span>
              <Building2 className="size-4 text-amber-400" />
            </div>
            <p className="text-slate-400">
              Fakultas Keguruan dan Ilmu Pendidikan, Universitas Lambung Mangkurat.
            </p>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-800 px-4 py-5 text-center text-xs text-slate-400">
        © 2026 Ruang Baca Jurusan Pendidikan Matematika ULM.
      </div>
    </footer>
  );
}
function FooterColumn({ title, links }: { title: string; links: Array<[string, string]> }) {
  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-white text-sm tracking-tight">{title}</h3>
      <div className="grid gap-2 text-xs text-slate-400">
        {links.map(([label, href]) => (
          <Link key={href} href={href} className="transition-colors duration-200 hover:text-white">
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
