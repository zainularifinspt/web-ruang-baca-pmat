import { PRODI_JOURNALS } from "../journals-data";
import { normalizeText } from "./core";
import type { ChatResult, ReaderSource } from "./types";

type SiteKnowledgeCard = {
  id: string;
  title: string;
  author: string;
  url: string;
  keywords: string[];
  phrases: string[];
  buildExcerpt: (context?: { thesisCount?: number }) => string;
};

const SITE_KNOWLEDGE_CARDS: SiteKnowledgeCard[] = [
  {
    id: "site-creator",
    title: "Pembuat & Pengembang Web Ruang Baca PMat",
    author: "Tentang Ruang Baca PMat",
    url: "/tentang",
    keywords: [
      "pembuat",
      "pengembang",
      "developer",
      "perancang",
      "pencipta",
      "kreator",
      "zainul",
      "arifin",
    ],
    phrases: [
      "pembuat web",
      "pembuat website",
      "yang membuat web",
      "yang membuat website",
      "yang buat web",
      "yang buat website",
      "web ini dibuat",
      "website ini dibuat",
      "dibuat oleh siapa",
      "siapa yang buat",
      "siapa yang membuat",
      "pengembang web",
      "pengembang website",
      "developer web",
      "karya siapa",
      "zainul arifin",
    ],
    buildExcerpt: () =>
      "Pembuat Website Ruang Baca PMat: Website Ruang Baca Jurusan Pendidikan Matematika FKIP Universitas Lambung Mangkurat dikembangkan secara khusus untuk mendukung ekosistem digital Jurusan Pendidikan Matematika FKIP ULM. Website ini dibuat oleh Dosen Jurusan Pendidikan Matematika yaitu M. Zainul Arifin, M.Pd.",
  },
  {
    id: "site-features",
    title: "Fitur & Menu Web Ruang Baca PMat FKIP ULM",
    author: "Beranda Web Ruang Baca PMat",
    url: "/",
    keywords: [
      "fitur",
      "menu",
      "fasilitas",
      "fungsi",
      "kegunaan",
      "navigasi",
      "portal",
      "beranda",
      "statistik",
      "grafik",
      "admin",
      "petugas",
      "dasbor",
      "dashboard",
    ],
    phrases: [
      "fitur apa",
      "ada fitur",
      "fitur web",
      "fitur website",
      "fitur ruang baca",
      "menu apa",
      "apa saja di web",
      "apa saja yang ada di web",
      "isi web",
      "fungsi web",
      "kegunaan web",
      "tentang web",
      "tentang website",
      "web ruang baca",
      "website ruang baca",
      "berapa skripsi",
      "jumlah skripsi",
      "total skripsi",
    ],
    buildExcerpt: (context) => {
      const countInfo =
        typeof context?.thesisCount === "number" && context.thesisCount > 0
          ? ` Repositori publik saat ini memuat ${context.thesisCount} koleksi skripsi mahasiswa terverifikasi.`
          : "";
      return `Fitur Utama Web Ruang Baca Jurusan Pendidikan Matematika FKIP ULM: (1) Beranda: pencarian cepat terpadu, kartu navigasi layanan, showcase jurnal ilmiah program studi, grafik kunjungan pengunjung, serta statistik koleksi dan kunjungan harian; (2) Katalog Skripsi: repositori tugas akhir S1 mahasiswa Pendidikan Matematika lengkap dengan metadata, abstrak, dan pembaca PDF digital; (3) Katalog Buku dan E-Book: informasi buku teks referensi, kode koleksi, lokasi rak, stok ketersediaan, dan pembaca e-book digital; (4) Pencarian Scopus: eksplorasi artikel ilmiah internasional terindeks Elsevier Scopus beserta data sitasi dan ekspor metadata referensi SLR ke Excel, CSV, atau RIS; (5) Presensi Pengunjung: pencatatan kunjungan mandiri digital berbasis pengisian otomatis NIM atau NIP; (6) Halaman Tentang: informasi profil, lokasi, jam operasional, kontak, layanan, dan pembuat website; (7) Asisten AI Tama: chatbot penelusuran repositori skripsi dan informasi resmi Web Ruang Baca; serta (8) Portal Login Admin, Dosen, dan Petugas untuk pengelolaan katalog, verifikasi koleksi, rekap presensi, laporan, dan peminjaman.${countInfo}`;
    },
  },
  {
    id: "site-about",
    title: "Profil, Lokasi, Jam Operasional, Kontak & Layanan Ruang Baca",
    author: "Tentang Ruang Baca PMat",
    url: "/tentang",
    keywords: [
      "lokasi",
      "alamat",
      "gedung",
      "tempat",
      "banjarmasin",
      "kayu",
      "tangi",
      "hasan",
      "basry",
      "jam",
      "buka",
      "tutup",
      "operasional",
      "istirahat",
      "jadwal",
      "senin",
      "selasa",
      "rabu",
      "kamis",
      "jumat",
      "sabtu",
      "minggu",
      "kontak",
      "email",
      "hubungi",
      "layanan",
      "peminjaman",
      "pinjam",
      "profil",
    ],
    phrases: [
      "ruang baca pmat",
      "tentang ruang baca",
      "dimana ruang baca",
      "di mana ruang baca",
      "lokasi ruang baca",
      "alamat ruang baca",
      "jam operasional",
      "jam buka",
      "jam tutup",
      "jam layanan",
      "jam istirahat",
      "kontak ruang baca",
      "email ruang baca",
      "layanan ruang baca",
      "cara pinjam",
      "repositori tertutup",
    ],
    buildExcerpt: () =>
      "Profil dan Informasi Layanan Ruang Baca PMat: Ruang Baca Jurusan Pendidikan Matematika Universitas Lambung Mangkurat merupakan fasilitas referensi akademik untuk membantu mahasiswa dan dosen menemukan literatur. Lokasi: Gedung Utama / Gedung Pendidikan Matematika FKIP ULM, Jl. Brigjen H. Hasan Basry Kayu Tangi, Banjarmasin, Kalimantan Selatan 70123. Jam Operasional: Senin sampai Kamis pukul 08.00 - 16.00 WITA, Jumat pukul 08.00 - 15.00 WITA, dan waktu istirahat pukul 12.00 - 13.00 WITA (Sabtu serta Minggu tidak beroperasi). Kontak: email edu.mat@ulm.ac.id, atau hubungi petugas yang sedang berjaga untuk informasi pendaftaran peminjaman dan akses repositori tertutup. Layanan utama meliputi peminjaman buku referensi, akses repositori skripsi digital, serta ruang baca dan diskusi ringan.",
  },
  {
    id: "site-scopus",
    title: "Fitur Pencarian Publikasi Ilmiah Scopus & Ekspor SLR",
    author: "Scopus Hub Ruang Baca PMat",
    url: "/scopus",
    keywords: [
      "scopus",
      "elsevier",
      "slr",
      "ekspor",
      "export",
      "xlsx",
      "excel",
      "csv",
      "ris",
      "sitasi",
      "internasional",
    ],
    phrases: [
      "pencarian scopus",
      "scopus hub",
      "systematic literature review",
      "ekspor referensi",
      "ekspor scopus",
      "jurnal internasional",
    ],
    buildExcerpt: () =>
      "Fitur Pencarian Publikasi Ilmiah Scopus di Web Ruang Baca PMat: Halaman Elsevier Scopus Hub digunakan untuk mencari referensi dan artikel jurnal internasional terindeks Scopus bagi mahasiswa dan dosen Pendidikan Matematika ULM. Fitur ini menyediakan mode pencarian Basic (judul, penulis, atau semua kolom) dan Advanced Query, pengurutan berdasarkan relevansi, terbaru, atau jumlah sitasi, serta filter tahun, bahasa, jenis dokumen, dan Open Access. Pengguna juga dapat mengekspor metadata artikel terpilih maupun hasil pencarian untuk kebutuhan Systematic Literature Review (SLR) ke format Excel (.xlsx), CSV (.csv), dan RIS (.ris).",
  },
  {
    id: "site-presensi",
    title: "Fitur Presensi & Buku Tamu Pengunjung Ruang Baca",
    author: "Presensi Ruang Baca PMat",
    url: "/presensi",
    keywords: [
      "presensi",
      "absen",
      "absensi",
      "kunjungan",
      "pengunjung",
      "kehadiran",
      "tamu",
      "nim",
      "nip",
    ],
    phrases: [
      "buku tamu",
      "presensi pengunjung",
      "daftar hadir",
      "catat kunjungan",
      "cara presensi",
      "isi presensi",
    ],
    buildExcerpt: () =>
      "Fitur Presensi Pengunjung Ruang Baca PMat: Halaman Buku Tamu dan Presensi Harian digunakan untuk pencatatan kehadiran mandiri Mahasiswa, Dosen, maupun pengunjung Umum di Ruang Baca Pendidikan Matematika FKIP ULM. Pengunjung cukup memasukkan NIM atau NIP agar nama, status pengunjung, dan program studi terisi otomatis apabila sudah terdaftar di sistem, lalu memilih keperluan kunjungan (Mencari buku, Membaca buku, Mencari referensi skripsi, Diskusi kelompok, Konsultasi akademik, atau Lainnya) sebelum menyimpan presensi.",
  },
  {
    id: "site-journals",
    title: "Jurnal Ilmiah Program Studi Pendidikan Matematika FKIP ULM",
    author: "Showcase Jurnal Prodi",
    url: "/",
    keywords: [
      "jurnal",
      "edumat",
      "jurmadikta",
      "sinta",
      "ojs",
      "issn",
      "redaksi",
      "editor",
      "publikasi",
    ],
    phrases: [
      "edu mat",
      "jurnal prodi",
      "jurnal jurusan",
      "jurnal pendidikan matematika",
      "jurnal mahasiswa",
      "pemimpin redaksi",
      "editor in chief",
    ],
    buildExcerpt: () =>
      PRODI_JOURNALS.map(
        (j) =>
          `${j.title} (${j.shortName}): ${j.accreditation}, terbit ${j.frequency}, Pemimpin Redaksi ${j.editorInChief || "-"}, ISSN cetak ${j.pIssn || "-"}, ISSN elektronik ${j.eIssn || "-"}, DOI ${j.doi || "-"}, email kontak ${j.contactEmail}. ${j.description} Ruang lingkup: ${j.scope.join("; ")}. Terindeks di: ${j.indexing.join(", ")}.`,
      ).join(" "),
  },
  {
    id: "site-tama",
    title: "Asisten AI Tama & Kebijakan Repositori Skripsi Web Ruang Baca",
    author: "Informasi Asisten Tama",
    url: "/katalog?tab=theses",
    keywords: [
      "tama",
      "chatbot",
      "asisten",
      "bot",
      "ai",
      "pengetahuan",
      "cakupan",
    ],
    phrases: [
      "siapa tama",
      "kamu siapa",
      "siapa kamu",
      "tama itu apa",
      "fungsi tama",
      "tama bisa apa",
      "kamu bisa apa",
      "bab iv",
      "bab 4",
      "disembunyikan",
      "tidak ada bab 4",
      "tidak ada bab iv",
    ],
    buildExcerpt: () =>
      "Asisten AI Tama dan Kebijakan Pembaca Skripsi di Web Ruang Baca PMat: Tama adalah asisten chatbot resmi di Web Ruang Baca Jurusan Pendidikan Matematika FKIP ULM. Pengetahuan Tama hanya mencakup informasi yang tersedia di Web Ruang Baca PMat serta koleksi repositori skripsi mahasiswa Pendidikan Matematika (judul, penulis mahasiswa, tahun, topik, dosen pembimbing, abstrak, dan isi PDF skripsi). Pada pembaca PDF maupun indeks publik skripsi, bagian Bab IV disembunyikan dari akses pembaca publik sesuai kebijakan perlindungan karya ilmiah Ruang Baca, sedangkan ketika pengguna membuka halaman detail satu skripsi tertentu, Tama otomatis terkunci khusus pada isi skripsi tersebut. Koleksi buku dan e-book tidak dimasukkan ke dalam pengetahuan AI Tama dan dapat ditelusuri langsung melalui halaman Katalog Buku.",
  },
];

function stemIndonesianNya(text: string): string {
  return text
    .split(" ")
    .filter(Boolean)
    .map((word) => (word.length >= 6 && word.endsWith("nya") ? word.slice(0, -3) : word))
    .join(" ");
}

export function isBookOnlyQuestion(question: string): boolean {
  const normalized = stemIndonesianNya(normalizeText(question));
  if (!normalized) return false;
  if (/\bbuku tamu\b/.test(normalized)) return false;
  const mentionsBook = /\b(?:buku|ebook|e book|isbn)\b/.test(normalized);
  if (!mentionsBook) return false;
  const mentionsThesis = /\b(?:skripsi|tugas akhir)\b/.test(normalized);
  if (mentionsThesis) return false;
  const asksAboutSiteOrPolicy =
    /\b(?:fitur|menu|layanan|website|web|lokasi|jam|operasional|pembuat|pengembang|tama|chatbot|asisten|presensi|scopus|jurnal)\b/.test(
      normalized,
    ) || /\b(?:halaman tentang|tentang ruang baca)\b/.test(normalized);
  return !asksAboutSiteOrPolicy;
}

export function bookExclusionAnswer(): ChatResult {
  return {
    status: "answered",
    paragraphs: [
      "Koleksi buku dan e-book tidak dimasukkan ke dalam pengetahuan asisten AI Tama. Anda dapat mencari buku referensi, melihat stok serta lokasi rak, atau membaca e-book langsung melalui menu Katalog Buku di Web Ruang Baca PMat.",
    ],
    sources: [
      {
        id: "site-katalog-buku",
        title: "Katalog Buku & E-Book Ruang Baca PMat",
        author: "Fitur Web Ruang Baca PMat",
        url: "/katalog?tab=books",
        excerpt:
          "Katalog Buku dan E-Book Digital Web Ruang Baca PMat menyediakan pencarian buku teks perkuliahan, kode koleksi, lokasi rak, stok ketersediaan, dan pembaca e-book.",
      },
    ],
  };
}

function cardToSource(
  id: string,
  context?: { thesisCount?: number },
): ReaderSource {
  const card = SITE_KNOWLEDGE_CARDS.find((c) => c.id === id)!;
  return {
    id: card.id,
    title: card.title,
    author: card.author,
    url: card.url,
    excerpt: card.buildExcerpt(context),
  };
}

export function directSiteKnowledgeAnswer(question: string): ChatResult | null {
  const raw = normalizeText(question);
  if (!raw) return null;
  const stemmed = stemIndonesianNya(raw);

  const asksHiddenChapterFour =
    /\bbab (?:iv|4|empat)\b/.test(stemmed) &&
    /\b(?:kenapa|mengapa|kok|tidak ada|hilang|disembunyikan|mana|dikunci|akses)\b/.test(
      stemmed,
    );

  if (
    !asksHiddenChapterFour &&
    /\b(?:skripsi|tugas akhir|bimbingan|pembimbing|abstrak|kualitatif|kuantitatif|eksperimen|hipotesis|sampel|populasi|instrumen|validitas)\b/.test(
      stemmed,
    )
  ) {
    return null;
  }

  if (asksHiddenChapterFour) {
    return {
      status: "answered",
      paragraphs: [
        "Pada pembaca PDF dan indeks publik Web Ruang Baca PMat, bagian Bab IV skripsi disembunyikan dari akses pembaca publik sesuai kebijakan perlindungan karya ilmiah Ruang Baca Jurusan Pendidikan Matematika FKIP ULM. Untuk informasi akses repositori tertutup, silakan hubungi petugas Ruang Baca.",
      ],
      sources: [cardToSource("site-tama")],
    };
  }

  const hasWebOrHereContext =
    /\b(?:web|website|situs|portal|aplikasi|sistem|ruang baca|pmat|ini)\b/.test(
      stemmed,
    );

  const asksCreator =
    (/\b(?:pembuat|pengembang|developer|perancang|pencipta|kreator)\b/.test(
      stemmed,
    ) &&
      (hasWebOrHereContext || /\bsiapa\b/.test(stemmed))) ||
    (/\bsiapa\b/.test(stemmed) &&
      /\b(?:membuat|buat|dibuat|membangun|dibangun|mengembangkan|dikembangkan|merancang|karya|buatan)\b/.test(
        stemmed,
      ) &&
      hasWebOrHereContext);

  if (asksCreator) {
    return {
      status: "answered",
      paragraphs: [
        "Website Ruang Baca Jurusan Pendidikan Matematika FKIP Universitas Lambung Mangkurat dibuat oleh M. Zainul Arifin, M.Pd., yang merupakan Dosen Jurusan Pendidikan Matematika FKIP ULM. Website ini dikembangkan secara khusus untuk mendukung ekosistem digital Jurusan Pendidikan Matematika FKIP ULM.",
      ],
      sources: [cardToSource("site-creator")],
    };
  }

  const asksTama =
    /\b(?:siapa tama|tama siapa|kamu siapa|siapa kamu|tama itu apa|apa itu tama|fungsi tama|tama bisa apa|kamu bisa apa|bisa bantu apa)\b/.test(
      stemmed,
    );
  if (asksTama) {
    return {
      status: "answered",
      paragraphs: [
        "Saya Tama, asisten AI resmi Web Ruang Baca Jurusan Pendidikan Matematika FKIP ULM. Saya dapat membantu menjawab pertanyaan seputar repositori skripsi mahasiswa Pendidikan Matematika serta informasi layanan, fitur, jurnal prodi, dan operasional yang tersedia di Web Ruang Baca PMat.",
      ],
      sources: [cardToSource("site-tama")],
    };
  }

  const asksFeatures =
    (/\b(?:fitur|menu)\b/.test(stemmed) &&
      (hasWebOrHereContext ||
        /\b(?:apa|ada|daftar|sebutkan|jelaskan)\b/.test(stemmed))) ||
    (/\b(?:apa saja yang ada|ada apa saja|fungsi|kegunaan)\b/.test(stemmed) &&
      /\b(?:web|website|situs|portal)\b/.test(stemmed));

  if (asksFeatures) {
    return {
      status: "answered",
      paragraphs: [
        "Web Ruang Baca PMat FKIP ULM menyediakan fitur utama meliputi Katalog Skripsi digital (lengkap dengan pembaca PDF tanpa Bab IV), Katalog Buku & E-Book referensi, Pencarian Artikel Ilmiah Scopus beserta ekspor metadata SLR (.xlsx, .csv, .ris), serta Presensi Pengunjung mandiri berbasis NIM atau NIP.",
        "Selain itu, tersedia showcase Jurnal Ilmiah Prodi (EDU-MAT & JURMADIKTA), grafik dan statistik kunjungan di Beranda, halaman Tentang, asisten AI Tama untuk penelusuran skripsi & info web, serta Portal Admin dan Petugas untuk pengelolaan layanan ruang baca.",
      ],
      sources: [cardToSource("site-features")],
    };
  }

  const asksHours =
    (/\b(?:jam|jadwal|pukul)\b/.test(stemmed) &&
      /\b(?:buka|tutup|operasional|layanan|istirahat|kerja|berapa)\b/.test(
        stemmed,
      )) ||
    (/\b(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/.test(stemmed) &&
      /\b(?:buka|tutup|libur|operasional)\b/.test(stemmed));
  const asksLocation =
    /\b(?:lokasi|alamat|gedung|letak)\b/.test(stemmed) ||
    (/\b(?:dimana|di mana)\b/.test(stemmed) && /\bruang baca\b/.test(stemmed));
  const asksContactOrService =
    (/\b(?:kontak|email|hubungi)\b/.test(stemmed) &&
      (hasWebOrHereContext || /\b(?:petugas|admin|prodi)\b/.test(stemmed))) ||
    (/\blayanan\b/.test(stemmed) && /\bruang baca\b/.test(stemmed));

  if (asksHours || asksLocation || asksContactOrService) {
    const paragraphs: string[] = [];
    if (asksLocation) {
      paragraphs.push(
        "Ruang Baca Jurusan Pendidikan Matematika berlokasi di Gedung Utama / Gedung Pendidikan Matematika FKIP Universitas Lambung Mangkurat (ULM), Jl. Brigjen H. Hasan Basry Kayu Tangi, Banjarmasin, Kalimantan Selatan 70123.",
      );
    }
    if (asksHours) {
      paragraphs.push(
        "Jam operasional Ruang Baca PMat adalah Senin–Kamis pukul 08.00–16.00 WITA dan Jumat pukul 08.00–15.00 WITA, dengan jam istirahat pukul 12.00–13.00 WITA (Sabtu dan Minggu tutup).",
      );
    }
    if (asksContactOrService) {
      paragraphs.push(
        "Kontak resmi Ruang Baca PMat dapat dihubungi melalui email edu.mat@ulm.ac.id atau langsung melalui petugas yang sedang berjaga. Layanan yang tersedia meliputi peminjaman buku referensi, akses repositori skripsi digital, serta ruang baca dan diskusi ringan.",
      );
    }
    return {
      status: "answered",
      paragraphs: paragraphs.slice(0, 3),
      sources: [cardToSource("site-about")],
    };
  }

  const asksPresensi =
    /\b(?:presensi|buku tamu|absen|absensi|daftar hadir)\b/.test(stemmed) &&
    (hasWebOrHereContext ||
      /\b(?:apa|bagaimana|cara|isi|mengisi|fitur|fungsi|catat|pengunjung)\b/.test(
        stemmed,
      ));
  if (asksPresensi) {
    return {
      status: "answered",
      paragraphs: [
        "Fitur Presensi Pengunjung di Web Ruang Baca PMat digunakan untuk mencatat kehadiran mandiri Mahasiswa, Dosen, maupun tamu Umum. Pengunjung cukup memasukkan NIM atau NIP agar identitas terdaftar terisi otomatis, memilih keperluan kunjungan, lalu menyimpan presensi.",
      ],
      sources: [cardToSource("site-presensi")],
    };
  }

  const asksScopus =
    /\bscopus\b/.test(stemmed) &&
    (hasWebOrHereContext ||
      /\b(?:apa|bagaimana|cara|fitur|fungsi|ekspor|export|slr|pakai|menggunakan|digunakan|menu|halaman)\b/.test(
        stemmed,
      ));
  if (asksScopus) {
    return {
      status: "answered",
      paragraphs: [
        "Fitur Pencarian Scopus di Web Ruang Baca PMat memungkinkan mahasiswa dan dosen menelusuri artikel jurnal internasional terindeks Elsevier Scopus dengan mode Basic maupun Advanced Query, memfilter hasil dan sitasi, serta mengekspor metadata referensi SLR ke format Excel (.xlsx), CSV (.csv), atau RIS (.ris).",
      ],
      sources: [cardToSource("site-scopus")],
    };
  }

  return null;
}

export function retrieveSiteKnowledgeSources(
  question: string,
  context?: { thesisCount?: number },
): ReaderSource[] {
  const rawNormalized = normalizeText(question);
  if (!rawNormalized) return [];
  const stemmed = stemIndonesianNya(rawNormalized);
  const paddedRaw = ` ${rawNormalized} `;
  const paddedStemmed = ` ${stemmed} `;
  const words = new Set([
    ...rawNormalized.split(" ").filter(Boolean),
    ...stemmed.split(" ").filter(Boolean),
  ]);

  const asksWebContext =
    /\b(?:web|website|situs|aplikasi|sistem|portal|ruang baca|tama|chatbot|asisten|fkip|ulm|pmat)\b/.test(
      stemmed,
    );

  const scored = SITE_KNOWLEDGE_CARDS.map((card) => {
    let score = 0;
    for (const phrase of card.phrases) {
      const normPhrase = normalizeText(phrase);
      if (
        paddedRaw.includes(` ${normPhrase} `) ||
        paddedStemmed.includes(` ${normPhrase} `)
      ) {
        score += 3;
      }
    }
    for (const kw of card.keywords) {
      const normKw = normalizeText(kw);
      if (normKw.includes(" ")) {
        if (
          paddedRaw.includes(` ${normKw} `) ||
          paddedStemmed.includes(` ${normKw} `)
        ) {
          score += 2;
        }
      } else if (words.has(normKw)) {
        score += 1.25;
      }
    }
    if (score > 0 && asksWebContext) {
      score += 1;
    }
    return { card, score };
  })
    .filter((entry) => entry.score >= 1.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return scored.map(({ card }) => ({
    id: card.id,
    title: card.title,
    author: card.author,
    url: card.url,
    excerpt: card.buildExcerpt(context),
  }));
}
