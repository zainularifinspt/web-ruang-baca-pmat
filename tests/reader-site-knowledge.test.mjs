import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(specifier, context, next) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !specifier.endsWith(".ts") &&
      !specifier.endsWith(".mjs")
    ) {
      const url = new URL(specifier + ".ts", context.parentURL);
      if (existsSync(fileURLToPath(url))) {
        return { url: url.href, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
});

const {
  bookExclusionAnswer,
  directSiteKnowledgeAnswer,
  isBookOnlyQuestion,
  retrieveSiteKnowledgeSources,
} = await import("../lib/reader/site-knowledge.ts");
const { queryTerms, retrieveChunks, validateAnswer, wantsThesisMethodology } =
  await import("../lib/reader/core.ts");
const { deepseekMessages } = await import("../lib/reader/chat.ts");
const { detectHiddenChapterFourPages } =
  await import("../lib/reader/on-demand.ts");

test("website knowledge answers creator, features, hours, scopus, and presensi questions", () => {
  for (const q of [
    "siapa pembuat web nya?",
    "website ruang baca ini dibuat oleh siapa?",
    "siapa pembuatnya?",
  ]) {
    const sources = retrieveSiteKnowledgeSources(q);
    assert.ok(sources.length > 0, `Expected site source for: ${q}`);
    assert.equal(sources[0].id, "site-creator");
    assert.match(sources[0].excerpt, /M\. Zainul Arifin, M\.Pd\./);
    assert.equal(sources[0].url, "/tentang");
  }

  const featureSources = retrieveSiteKnowledgeSources(
    "apa saja fitur yang ada di web ruang baca?",
    { thesisCount: 204 },
  );
  assert.ok(featureSources.some((s) => s.id === "site-features"));
  assert.match(
    featureSources.find((s) => s.id === "site-features").excerpt,
    /204 koleksi skripsi/,
  );

  const aboutSources = retrieveSiteKnowledgeSources(
    "jam operasional dan alamat lokasi ruang baca pmat dimana?",
  );
  assert.ok(aboutSources.some((s) => s.id === "site-about"));
  assert.match(
    aboutSources.find((s) => s.id === "site-about").excerpt,
    /08\.00 - 16\.00 WITA/,
  );

  const presensiSources = retrieveSiteKnowledgeSources(
    "bagaimana cara mengisi buku tamu presensi pengunjung?",
  );
  assert.ok(presensiSources.some((s) => s.id === "site-presensi"));

  const unrelated = retrieveSiteKnowledgeSources(
    "siapa presiden pertama amerika serikat?",
  );
  assert.equal(unrelated.length, 0);

  const instantCreator = directSiteKnowledgeAnswer("siapa yang membuat web ini?");
  assert.ok(instantCreator);
  assert.equal(instantCreator.status, "answered");
  assert.match(instantCreator.paragraphs[0], /M\. Zainul Arifin, M\.Pd\./);
  assert.equal(instantCreator.sources[0].url, "/tentang");

  const instantFeatures = directSiteKnowledgeAnswer("apa saja fitur di web ruang baca?");
  assert.ok(instantFeatures);
  assert.equal(instantFeatures.sources[0].id, "site-features");

  const instantHours = directSiteKnowledgeAnswer("jam berapa ruang baca buka?");
  assert.ok(instantHours);
  assert.match(instantHours.paragraphs.join(" "), /08\.00/);

  const instantBab4 = directSiteKnowledgeAnswer("kenapa bab 4 skripsi disembunyikan?");
  assert.ok(instantBab4);
  assert.equal(instantBab4.sources[0].id, "site-tama");

  // Thesis & outside questions must NOT be short-circuited by directSiteKnowledgeAnswer
  for (const thesisOrOutside of [
    "siapa saja penulis yang membuat skripsi kualitatif tentang geogebra?",
    "skripsi bimbingan Pak Zainul Arifin",
    "cari skripsi tentang pengembangan web pembelajaran matematika",
    "siapa presiden pertama amerika serikat?",
  ]) {
    assert.equal(directSiteKnowledgeAnswer(thesisOrOutside), null);
  }
});

test("book questions are excluded from AI knowledge without blocking buku tamu or thesis titles", () => {
  assert.equal(isBookOnlyQuestion("cari buku tentang statistika"), true);
  assert.equal(isBookOnlyQuestion("ada ebook kalkulus tidak?"), true);
  assert.equal(isBookOnlyQuestion("siapa penulis buku aljabar linear?"), true);

  assert.equal(
    isBookOnlyQuestion("bagaimana cara mengisi buku tamu ruang baca?"),
    false,
  );
  assert.equal(
    isBookOnlyQuestion("cari skripsi tentang pengembangan buku ajar matematika"),
    false,
  );
  assert.equal(
    isBookOnlyQuestion("apa saja fitur di web ini, apakah ada menu buku?"),
    false,
  );

  const exclusion = bookExclusionAnswer();
  assert.equal(exclusion.status, "answered");
  assert.equal(exclusion.sources[0].url, "/katalog?tab=books");
  assert.match(exclusion.paragraphs[0], /tidak dimasukkan ke dalam pengetahuan/i);
});

test("thesis query terms strip conversational filler words and preserve author in BUKTI_JSON", () => {
  assert.deepEqual(
    queryTerms("siapa saja penulis yang membuat skripsi kualitatif tentang geogebra?"),
    ["kualitatif", "geogebra"],
  );
  assert.deepEqual(
    queryTerms("skripsi bimbingan Pak Zainul Arifin"),
    ["zainul", "arifin"],
  );
  assert.equal(wantsThesisMethodology("Metodenya apa?"), true);

  const messages = deepseekMessages(
    "siapa penulisnya?",
    [
      {
        id: "thesis-1:rev:p1-0",
        title: "Analisis Pemahaman Konsep Berbantuan GeoGebra",
        author: "Siti Aminah",
        page: 31,
        label: "31",
        url: "/katalog/skripsi/1?page=31",
        excerpt:
          "Jenis penelitian yang digunakan adalah penelitian deskriptif dengan pendekatan kualitatif.",
      },
    ],
    [],
    false,
  );
  const userPayload = JSON.parse(messages[1].content);
  assert.equal(userPayload.BUKTI_JSON[0].author, "Siti Aminah");

  const validated = validateAnswer(
    {
      paragraphs: [
        "Skripsi Analisis Pemahaman Konsep Berbantuan GeoGebra ditulis oleh Siti Aminah menggunakan pendekatan kualitatif.",
      ],
      citations: [
        {
          id: "thesis-1:rev:p1-0",
          quote:
            "Jenis penelitian yang digunakan adalah penelitian deskriptif dengan pendekatan kualitatif.",
        },
      ],
    },
    [
      {
        id: "thesis-1:rev:p1-0",
        title: "Analisis Pemahaman Konsep Berbantuan GeoGebra",
        author: "Siti Aminah",
        page: 31,
        label: "31",
        url: "/katalog/skripsi/1?page=31",
        excerpt:
          "Jenis penelitian yang digunakan adalah penelitian deskriptif dengan pendekatan kualitatif.",
      },
    ],
  );
  assert.ok(validated);
  assert.equal(validated.sources[0].author, "Siti Aminah");
});

test("on-demand thesis Chapter IV detector handles single-line headings, margin page numbers, TOC, and redacted PDFs", () => {
  // 1. TOC + margin page numbers + single-line chapter titles (like real ULM theses)
  const ulmPages = [
    ["PENGARUH PENDEKATAN PENDIDIKAN MATEMATIKA REALISTIK", "Nor Rizki Agustina"],
    ["ABSTRAK", "Penelitian ini bertujuan mengetahui pengaruh PMR menggunakan metode kuasi eksperimen."],
    ["viii", "DAFTAR ISI", "BAB III METODE PENELITIAN ............ 25", "BAB IV HASIL DAN PEMBAHASAN ............ 38", "BAB V PENUTUP ............ 62"],
    ["1 BAB I", "PENDAHULUAN", "Latar belakang masalah pembelajaran bangun datar."],
    ["25 BAB III METODE PENELITIAN", "Penelitian ini merupakan penelitian kuantitatif dengan desain quasi experimental."],
    ["38 BAB IV HASIL PENELITIAN DAN PEMBAHASAN", "Data hasil belajar rahasia Bab IV halaman pertama."],
    ["39", "Pembahasan lanjutan Bab IV yang harus tetap disembunyikan."],
    ["62 BAB V PENUTUP", "Kesimpulan penelitian menunjukkan terdapat pengaruh signifikan."],
  ];
  const hidden = detectHiddenChapterFourPages("thesis", ulmPages);
  assert.ok(hidden);
  assert.deepEqual([...hidden], [6, 7]);

  // 2. Bab IV present without Bab V -> hides from Bab IV through end of PDF
  const noBabV = ulmPages.slice(0, 7);
  const hiddenToEnd = detectHiddenChapterFourPages("thesis", noBabV);
  assert.ok(hiddenToEnd);
  assert.deepEqual([...hiddenToEnd], [6, 7]);

  // 3. Already-redacted "File PDF Tanpa Bab 4" (Bab III followed by Bab V, no Bab IV)
  const redactedPages = [
    ["Judul Skripsi"],
    ["BAB III", "METODE PENELITIAN"],
    ["Populasi dan sampel penelitian"],
    ["BAB V", "PENUTUP"],
  ];
  const hiddenRedacted = detectHiddenChapterFourPages("thesis", redactedPages);
  assert.ok(hiddenRedacted);
  assert.deepEqual([...hiddenRedacted], []);

  // 4. Methodology retrieval matches kuasi eksperimen / pendekatan kuantitatif & dotted lines in Bab III
  const chunks = [
    {
      id: "toc",
      page: 3,
      text: "DAFTAR ISI BAB III METODE PENELITIAN ........ 25 BAB IV HASIL ........ 38",
    },
    {
      id: "bab1",
      page: 5,
      text: "Guru di kelas masih sering menggunakan metode ceramah dalam menjelaskan materi bangun datar.",
    },
    {
      id: "bab3",
      page: 25,
      text: "Pendekatan yang digunakan adalah pendekatan kuantitatif dengan kuasi eksperimen (nonequivalent control group) ..... tabel desain.",
    },
  ];
  const matched = retrieveChunks(
    { kind: "thesis", chunks },
    "skripsi ini pakai metode apa?",
  );
  assert.ok(matched.length > 0);
  assert.equal(matched[0].id, "bab3");
  assert.ok(!matched.some((c) => c.id === "toc"));
});

test("on-demand server pdfjs loader works without @napi-rs/canvas and preloads worker", async () => {
  const { execFileSync } = await import("node:child_process");
  const script = `
    import { existsSync } from "node:fs";
    import Module, { registerHooks } from "node:module";
    import { fileURLToPath } from "node:url";
    registerHooks({
      resolve(specifier, context, next) {
        if ((specifier.startsWith("./") || specifier.startsWith("../")) && !specifier.endsWith(".ts") && !specifier.endsWith(".mjs")) {
          const url = new URL(specifier + ".ts", context.parentURL);
          if (existsSync(fileURLToPath(url))) return { url: url.href, shortCircuit: true };
        }
        return next(specifier, context);
      },
    });
    const origLoad = Module._load;
    Module._load = function (request, parent, isMain) {
      if (request === "@napi-rs/canvas") throw new Error("Simulated missing @napi-rs/canvas");
      return origLoad.apply(this, arguments);
    };
    const { loadServerPdfjs } = await import("./lib/reader/on-demand.ts");
    const pdfjs = await loadServerPdfjs();
    if (typeof pdfjs.getDocument !== "function") throw new Error("getDocument missing");
    if (!globalThis.pdfjsWorker?.WorkerMessageHandler) throw new Error("WorkerMessageHandler missing");
    console.log("PDFJS_SERVERLESS_OK");
  `;
  const output = execFileSync(
    process.execPath,
    ["--experimental-strip-types", "--input-type=module", "-e", script],
    { encoding: "utf8" },
  );
  assert.ok(output.includes("PDFJS_SERVERLESS_OK"));
});
