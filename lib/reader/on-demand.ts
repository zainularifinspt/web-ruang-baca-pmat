import type { Book, Thesis } from "@/lib/types";
import { chunkPages, readerUrl, retrieveChunks } from "./core";
import { downloadPdf } from "./network";
import type { ReaderDocument, ReaderKind, ReaderPage, ReaderSource } from "./types";

type CachedExtract = {
  expires: number;
  doc: ReaderDocument;
};

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 8;
const onDemandCache = new Map<string, CachedExtract>();

export function buildCatalogMetadataSource(
  item: Book | Thesis,
  index = 0,
): ReaderSource {
  const fullText =
    item.type === "book"
      ? `Judul Buku: ${item.title}. Penulis: ${item.author}. Penerbit: ${item.publisher || "-"}. Tahun: ${item.year}. Kategori: ${item.category}. Lokasi Rak: ${item.rackLocation || item.location}. Status: ${item.status} (Tersedia ${item.available} dari ${item.stock}). ISBN: ${item.isbn || "-"}. Kata Kunci: ${item.keywords.join(", ")}. ${item.notes || ""}`.trim()
      : `Judul Skripsi: ${item.title}. Penulis: ${item.studentName}. Tahun: ${item.year}. Topik: ${item.topic}. Pembimbing 1: ${item.supervisor1}. Pembimbing 2: ${item.supervisor2}. Lokasi: ${item.physicalLocation || item.location}. Kata Kunci: ${item.keywords.join(", ")}. Abstrak: ${item.abstract || "-"}`.trim();

  return {
    id: `catalog-${index}`,
    title: item.title,
    author: item.type === "book" ? item.author : item.studentName,
    url:
      item.type === "book" && item.pdfUrl
        ? readerUrl("book", item.id)
        : `/katalog/${item.type === "book" ? "buku" : "skripsi"}/${encodeURIComponent(item.id)}`,
    excerpt: fullText.slice(0, 1800),
  };
}

function isTocOrListPage(lines: string[]): boolean {
  const top = lines
    .slice(0, 10)
    .map((l) => l.replace(/^(?:\d{1,3}|[ivxlcdm]{1,6})\s+/i, "").trim());
  if (
    top.some((l) =>
      /^(?:daftar\s+(?:isi|tabel|gambar|lampiran)|table\s+of\s+contents)\b/i.test(
        l,
      ),
    )
  ) {
    return true;
  }
  const tocLines = lines.filter((l) =>
    /\.{3,}\s*(?:\d{1,4}|[ivxlcdm]{1,8})\s*$/i.test(l),
  );
  return tocLines.length >= 2;
}

function cleanHeadingLine(line: string): string {
  return line
    .trim()
    .replace(/^(?:\d{1,3}|[ivxlcdm]{1,6})\s+(?=BAB\b)/i, "")
    .replace(/\s+\d{1,3}$/, "")
    .trim();
}

function matchesChapterHeading(
  lines: string[],
  roman: string,
  num: string,
  titleWordsPattern: string,
): boolean {
  if (isTocOrListPage(lines)) return false;
  const topLines = lines.filter(Boolean).slice(0, 10);
  const standaloneRe = new RegExp(
    `^BAB\\s*(?:${roman}|${num})\\s*[.:–—-]?$`,
    "i",
  );
  const titledRe = new RegExp(
    `^BAB\\s*(?:${roman}|${num})\\b\\s*[.:–—-]?\\s*(?:${titleWordsPattern})\\b`,
    "i",
  );
  for (const rawLine of topLines) {
    if (/\.{3,}\s*(?:\d+|[ivxlcdm]+)\s*$/i.test(rawLine)) continue;
    const cleaned = cleanHeadingLine(rawLine);
    if (standaloneRe.test(cleaned) || titledRe.test(cleaned)) {
      return true;
    }
  }
  // Match ThesisPdfViewer's top-of-page heading check (when not a TOC entry)
  const joinedTop = topLines.slice(0, 4).join(" ").trim();
  if (
    !/\.{3,}/.test(joinedTop) &&
    new RegExp(`^(?:\\d{1,3}\\s+)?BAB\\s*(?:${roman}|${num})\\b`, "i").test(
      joinedTop,
    )
  ) {
    return true;
  }
  return false;
}

export function detectHiddenChapterFourPages(
  kind: ReaderKind,
  pageLineLists: string[][],
): Set<number> | null {
  const hidden = new Set<number>();
  if (kind !== "thesis") return hidden;
  const totalPages = pageLineLists.length;
  if (!totalPages) return null;

  const iiiStarts = pageLineLists.flatMap((lines, i) =>
    matchesChapterHeading(lines, "III", "3", "METODE|METODOLOGI")
      ? [i + 1]
      : [],
  );
  const ivStarts = pageLineLists.flatMap((lines, i) =>
    matchesChapterHeading(
      lines,
      "IV",
      "4",
      "HASIL|PEMBAHASAN|TEMUAN|ANALISIS|DESKRIPSI|PAPARAN",
    )
      ? [i + 1]
      : [],
  );
  const vStarts = pageLineLists.flatMap((lines, i) =>
    matchesChapterHeading(
      lines,
      "V",
      "5",
      "PENUTUP|KESIMPULAN|SIMPULAN|SARAN",
    )
      ? [i + 1]
      : [],
  );

  if (ivStarts.length >= 1) {
    const start = ivStarts[0];
    const end = vStarts.find((p) => p > start);
    const lastHidden = end ? end - 1 : totalPages;
    for (let page = start; page <= lastHidden; page++) {
      hidden.add(page);
    }
    return hidden;
  }

  // Fallback check: standalone "HASIL PENELITIAN DAN PEMBAHASAN" heading without "BAB IV"
  const hasilStarts = pageLineLists.flatMap((lines, i) => {
    if (isTocOrListPage(lines)) return [];
    const top = lines.filter(Boolean).slice(0, 6).map(cleanHeadingLine);
    return top.some((l) =>
      /^HASIL\s+(?:PENELITIAN\s+)?DAN\s+PEMBAHASAN$/i.test(l),
    )
      ? [i + 1]
      : [];
  });
  if (hasilStarts.length >= 1) {
    const start = hasilStarts[0];
    const end = vStarts.find((p) => p > start);
    const lastHidden = end ? end - 1 : totalPages;
    for (let page = start; page <= lastHidden; page++) {
      hidden.add(page);
    }
    return hidden;
  }

  // Redacted "File PDF Tanpa Bab 4": Bab III and Bab V exist in order and no Bab IV exists
  if (
    iiiStarts.length >= 1 &&
    vStarts.length >= 1 &&
    iiiStarts[0] < vStarts[0]
  ) {
    return hidden;
  }

  return null;
}

function hasSevereBoundaryDamage(text: string): boolean {
  return (text.match(/[A-Za-z]{28,}/g) || []).length >= 6;
}

async function extractSinglePageLines(
  pdfDoc: { getPage: (n: number) => Promise<{ getTextContent: () => Promise<{ items: unknown[] }>; cleanup: () => void }> },
  pageNum: number,
): Promise<string[]> {
  const page = await pdfDoc.getPage(pageNum);
  try {
    const tc = await page.getTextContent();
    const linesMap = new Map<number, { x: number; str: string }[]>();
    for (const rawItem of tc.items) {
      const textItem = rawItem as { str?: unknown; transform?: number[] };
      if (
        typeof textItem.str !== "string" ||
        !textItem.str.trim() ||
        !Array.isArray(textItem.transform)
      ) {
        continue;
      }
      const y = Math.round(textItem.transform[5] / 4) * 4;
      if (!linesMap.has(y)) linesMap.set(y, []);
      linesMap.get(y)!.push({
        x: textItem.transform[4],
        str: textItem.str,
      });
    }
    return [...linesMap.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) =>
        items
          .sort((a, b) => a.x - b.x)
          .map((it) => it.str)
          .join(" ")
          .replace(/\s+/g, " ")
          .trim(),
      )
      .filter(Boolean);
  } finally {
    page.cleanup();
  }
}

async function extractOnDemandDocument(
  item: Book | Thesis,
  pdfUrl: string,
): Promise<ReaderDocument | null> {
  const cacheKey = `${item.type}:${item.id}:${pdfUrl}`;
  const now = Date.now();
  const cached = onDemandCache.get(cacheKey);
  if (cached && cached.expires > now) return cached.doc;

  try {
    const buffer = await downloadPdf(pdfUrl);
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdfDoc = await pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    }).promise;

    if (item.type === "thesis" && pdfDoc.numPages > 450) {
      await pdfDoc.destroy();
      return null;
    }
    const totalPages = Math.min(pdfDoc.numPages, 450);
    const pageLineLists: string[][] = new Array(totalPages);
    const pageTexts: string[] = new Array(totalPages);

    const batchSize = 10;
    for (let start = 1; start <= totalPages; start += batchSize) {
      const end = Math.min(totalPages, start + batchSize - 1);
      const batchNums = Array.from(
        { length: end - start + 1 },
        (_, idx) => start + idx,
      );
      const batchLines = await Promise.all(
        batchNums.map((num) => extractSinglePageLines(pdfDoc, num)),
      );
      for (let idx = 0; idx < batchNums.length; idx++) {
        const pageIndex = batchNums[idx] - 1;
        pageLineLists[pageIndex] = batchLines[idx];
        pageTexts[pageIndex] = batchLines[idx].join("\n").trim();
      }
    }
    await pdfDoc.destroy();

    const hidden = detectHiddenChapterFourPages(item.type, pageLineLists);
    if (!hidden) return null;

    const pages: ReaderPage[] = [];
    for (let i = 0; i < totalPages; i++) {
      const pageNum = i + 1;
      if (hidden.has(pageNum)) continue;
      const text = pageTexts[i];
      const quality =
        text.length < 30
          ? "image"
          : hasSevereBoundaryDamage(text)
            ? "poor"
            : "text";
      pages.push({
        number: pageNum,
        label: String(pageNum),
        width: 600,
        height: 800,
        text,
        words: [],
        image: "",
        thumbnail: "",
        hd: "",
        quality,
      });
    }

    const doc: ReaderDocument = {
      schema: 1,
      key: `${item.type}-${item.id}`,
      collectionId: item.id,
      kind: item.type,
      title: item.title,
      author: item.type === "book" ? item.author : item.studentName,
      revision: "live",
      sourceHash: "live",
      sourceUrl: pdfUrl,
      policy: "public-v1-no-chapter-iv",
      createdAt: new Date().toISOString(),
      totalPages,
      outline: [],
      embeddingReady: false,
      pages,
      chunks: chunkPages(pages),
    };

    if (onDemandCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = onDemandCache.keys().next().value;
      if (oldestKey) onDemandCache.delete(oldestKey);
    }
    onDemandCache.set(cacheKey, { expires: now + CACHE_TTL_MS, doc });
    return doc;
  } catch {
    return null;
  }
}

export async function retrieveOnDemandSources(
  item: Book | Thesis,
  question: string,
  embedding?: number[],
  page?: number,
): Promise<ReaderSource[]> {
  const metadataSource = buildCatalogMetadataSource(item, 0);
  const pdfUrl =
    item.type === "thesis"
      ? item.pdfR2?.trim() || item.pdfUrl?.trim()
      : item.pdfUrl?.trim();

  const metadata = page === undefined ? [metadataSource] : [];
  if (!pdfUrl) return metadata;

  const doc = await extractOnDemandDocument(item, pdfUrl);
  if (
    !doc ||
    (page !== undefined && !doc.pages.some((p) => p.number === page))
  ) {
    return metadata;
  }

  const chunks = retrieveChunks(doc, question, embedding, page);
  const pdfSources: ReaderSource[] = chunks.map((c) => ({
    id: `${doc.key}:live:${c.id}`,
    title: doc.title,
    author: doc.author,
    page: c.page,
    label: String(c.page),
    url: readerUrl(item.type, item.id, c.page),
    excerpt: c.text,
  }));

  return [...pdfSources.slice(0, 5), ...metadata];
}
