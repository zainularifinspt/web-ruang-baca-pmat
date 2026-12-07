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
const { queryTerms, validateAnswer, wantsThesisMethodology } =
  await import("../lib/reader/core.ts");
const { deepseekMessages } = await import("../lib/reader/chat.ts");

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
