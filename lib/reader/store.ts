import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { publicCollection, sourceUrl } from "./catalog";
import { readPilotBook, readPilotPages } from "./pilot";
import { PILOT_BOOK_ID } from "./pilot-config";
import {
  READER_POLICY,
  normalizeText,
  readerKey,
  readerUrl,
  searchPages,
  snippet,
  retrieveChunks,
  queryTerms,
  thesisMethodologyPhrases,
  wantsThesisMethodology,
  hasPoorWordBoundaries,
} from "./core";
import type {
  ReaderDocument,
  ReaderKind,
  ReaderSource,
  ReaderPage,
  SearchHit,
} from "./types";

export const readerLocal = () =>
  process.env.READER_STORAGE === "local" ||
  (process.env.NODE_ENV !== "production" && !process.env.READER_STORAGE);
export const dataRoot = () =>
  path.resolve(
    /* turbopackIgnore: true */ process.env.READER_DATA_DIR || ".reader-data",
  );
const documentCache = new Map<string, { mtime: number; doc: ReaderDocument }>();
export async function readLocalDocument(
  key: string,
): Promise<ReaderDocument | null> {
  if (!/^(book|thesis)-[a-zA-Z0-9_-]{1,160}$/.test(key)) return null;
  try {
    const file = path.join(dataRoot(), key, "document.json");
    const mtime = (await stat(file)).mtimeMs;
    const cached = documentCache.get(key);
    if (cached?.mtime === mtime) return cached.doc;
    const doc = JSON.parse(await readFile(file, "utf8"));
    if (documentCache.size > 8)
      documentCache.delete(documentCache.keys().next().value!);
    documentCache.set(key, { mtime, doc });
    return doc;
  } catch {
    return null;
  }
}
export async function getReaderDocument(
  kind: ReaderKind,
  id: string,
): Promise<ReaderDocument | null> {
  const item = await publicCollection(kind, id);
  if (!item) return null;
  const key = readerKey(kind, id);
  let doc: ReaderDocument | null = null;
  if (readerLocal()) doc = await readLocalDocument(key);
  else {
    const pilot = kind === "book" && id === PILOT_BOOK_ID;
    const db = createSupabaseAdminClient();
    const { data: d, error } = await db
      .from("reader_documents")
      .select("*")
      .eq("id", key)
      .maybeSingle();
    if (error && !(pilot && ["PGRST205", "42P01"].includes(error.code)))
      throw new Error(
        "Penyimpanan pembaca belum diaktifkan. Silakan gunakan katalog sementara.",
      );
    if (!d && pilot) {
      const book = await readPilotBook();
      return book?.policy === READER_POLICY &&
        book.sourceUrl === sourceUrl(item)
        ? book
        : null;
    }
    if (!d?.active_revision || !d.is_public) return null;
    const [{ data: v }, pages] = await Promise.all([
      db
        .from("reader_document_versions")
        .select("*")
        .eq("document_id", key)
        .eq("id", d.active_revision)
        .single(),
      readPublishedPages(db, key, d.active_revision),
    ]);
    if (!v || !pages || (kind === "book" && pages.length !== v.total_pages))
      return null;
    doc = {
      schema: 1,
      key,
      collectionId: id,
      kind,
      title: d.title || item.title,
      author:
        d.author ||
        ("studentName" in item
          ? item.studentName
          : "author" in item
            ? item.author
            : ""),
      revision: v.id,
      sourceHash: v.source_hash,
      sourceUrl: v.source_url,
      policy: v.policy,
      createdAt: v.created_at,
      totalPages: v.total_pages,
      outline: v.outline,
      embeddingModel: v.embedding_model,
      embeddingReady: v.embedding_ready,
      pages: pages.map((p) => ({
        ...p,
        number: p.page_number,
        text: "",
        words: [],
        quality: p.quality,
      })),
      chunks: [],
    };
  }
  if (!doc || doc.policy !== READER_POLICY || doc.sourceUrl !== sourceUrl(item))
    return null;
  return doc;
}
async function readPublishedPages(
  db: ReturnType<typeof createSupabaseAdminClient>,
  key: string,
  revision: string,
) {
  const batchSize = 1000;
  const pages = [];
  for (let offset = 0; ; offset += batchSize) {
    const { data, error } = await db
      .from("reader_pages")
      .select("page_number,label,width,height,image,thumbnail,hd,quality")
      .eq("document_id", key)
      .eq("revision", revision)
      .order("page_number")
      .range(offset, offset + batchSize - 1);
    if (error || !data) return null;
    pages.push(...data);
    if (data.length < batchSize) return pages;
  }
}
export async function readerPage(
  doc: ReaderDocument,
  number: number,
): Promise<ReaderPage | null> {
  if (doc.storage === "pilot") {
    if (!doc.pages.some((page) => page.number === number)) return null;
    return (
      (await readPilotPages(doc.revision)).find(
        (page) => page.number === number,
      ) || null
    );
  }
  if (readerLocal()) return doc.pages.find((p) => p.number === number) || null;
  const { data } = await createSupabaseAdminClient()
    .from("reader_pages")
    .select("*")
    .eq("document_id", doc.key)
    .eq("revision", doc.revision)
    .eq("page_number", number)
    .maybeSingle();
  return data
    ? { ...data, number: data.page_number, text: data.text_content }
    : null;
}
export async function searchDocument(
  doc: ReaderDocument,
  query: string,
  offset: number,
): Promise<SearchHit[]> {
  if (doc.storage === "pilot") {
    const pages = await readPilotPages(doc.revision);
    return searchPages({ ...doc, pages }, query).slice(offset, offset + 21);
  }
  if (readerLocal()) return searchPages(doc, query).slice(offset, offset + 21);
  const { data, error } = await createSupabaseAdminClient().rpc(
    "reader_search",
    {
      p_document: doc.key,
      p_revision: doc.revision,
      p_query: query,
      p_offset: offset,
    },
  );
  if (error) throw new Error("Pencarian belum dapat dijalankan.");
  return (data || []).map(
    (p: {
      page_number: number;
      label: string;
      text_content: string;
      score: number;
    }): SearchHit => ({
      page: p.page_number,
      label: p.label,
      excerpt: snippet(p.text_content, query),
      score: p.score,
      quality: hasPoorWordBoundaries(p.text_content) ? "poor" : "text",
      matches: [],
    }),
  );
}
export type ThesisRetrievalContext = {
  allowedTheses?: Map<
    string,
    {
      id: string;
      type: "thesis";
      title: string;
      studentName: string;
      topic?: string;
      pdfUrl?: string;
      pdfR2?: string;
    }
  >;
  partialCandidates?: Array<{
    thesisId: string;
    missingTerms: string[];
  }>;
};

export async function retrieveSources(
  query: string,
  doc: ReaderDocument | null,
  embedding?: number[],
  page?: number,
  context?: ThesisRetrievalContext,
): Promise<ReaderSource[]> {
  if (doc && doc.kind !== "thesis") return [];
  if (readerLocal()) {
    const keys = doc
      ? [doc.key]
      : (await readdir(/* turbopackIgnore: true */ dataRoot()).catch(() => [])).filter((k) =>
          k.startsWith("thesis-"),
        );
    const found: { source: ReaderSource; score: number }[] = [];
    for (const key of keys) {
      const candidate = doc || (await readLocalDocument(key));
      if (!candidate || candidate.kind !== "thesis") continue;
      const allowed =
        doc ||
        (await getReaderDocument(candidate.kind, candidate.collectionId));
      if (!allowed) continue;
      for (const c of retrieveChunks(
        allowed,
        query,
        allowed.embeddingReady ? embedding : undefined,
        page,
      )) {
        const p = allowed.pages.find((p) => p.number === c.page);
        found.push({
          score: c.score,
          source: {
            id: `${allowed.key}:${allowed.revision}:${c.id}`,
            title: allowed.title,
            author: allowed.author,
            page: c.page,
            label: p?.label,
            revision: allowed.revision,
            url: readerUrl(
              allowed.kind,
              allowed.collectionId,
              c.page,
              allowed.revision,
            ),
            excerpt: c.text,
          },
        });
      }
    }
    return found
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((f) => f.source);
  }
  if (doc?.kind === "thesis" && wantsThesisMethodology(query)) {
    const db = createSupabaseAdminClient();
    const allowed = new Map(doc.pages.map((p) => [p.number, p]));
    const chunks: ReaderDocument["chunks"] = [];
    const batchSize = 300;
    for (let offset = 0; ; offset += batchSize) {
      let request = db.from("reader_chunks")
        .select("id,page_number,text_content")
        .eq("document_id", doc.key)
        .eq("revision", doc.revision);
      if (page !== undefined) request = request.eq("page_number", page);
      const { data, error } = await request.order("id").range(offset, offset + batchSize - 1);
      if (error) throw new Error("Indeks metode skripsi belum dapat dibaca.");
      for (const row of data || []) {
        if (allowed.has(row.page_number))
          chunks.push({ id: row.id, page: row.page_number, text: row.text_content });
      }
      if (!data || data.length < batchSize) break;
    }
    return retrieveChunks({ ...doc, chunks }, query, undefined, page).map((chunk) => ({
      id: `${doc.key}:${doc.revision}:${chunk.id}`,
      title: doc.title,
      author: doc.author,
      page: chunk.page,
      label: allowed.get(chunk.page)?.label,
      revision: doc.revision,
      url: readerUrl(doc.kind, doc.collectionId, chunk.page, doc.revision),
      excerpt: chunk.text,
    }));
  }
  const terms = queryTerms(query);
  const db = createSupabaseAdminClient();
  if (!doc && !embedding) {
    if (!terms.length) return [];
    type ChunkRow = {
      id: string;
      document_id: string;
      revision: string;
      page_number: number;
      text_content: string;
    };
    const findGlobal = (keywords: string) =>
      db
        .from("reader_chunks")
        .select("id,document_id,revision,page_number,text_content")
        .like("document_id", "thesis-%")
        .textSearch("search_vector", keywords, { config: "simple", type: "websearch" })
        .limit(48);

    const partialCandidates = (context?.partialCandidates || []).slice(0, 20);
    const partialKeys = partialCandidates.flatMap((c) => {
      try {
        return [readerKey("thesis", c.thesisId)];
      } catch {
        return [];
      }
    });
    const uniqueMissingTerms = [
      ...new Set(partialCandidates.flatMap((c) => c.missingTerms)),
    ];

    const [directRes, partialRes] = await Promise.all([
      findGlobal(terms.join(" ")),
      partialKeys.length && uniqueMissingTerms.length
        ? db
            .from("reader_chunks")
            .select("id,document_id,revision,page_number,text_content")
            .in("document_id", partialKeys)
            .textSearch("search_vector", uniqueMissingTerms.join(" OR "), {
              config: "simple",
              type: "websearch",
            })
            .limit(48)
        : Promise.resolve({ data: [] as ChunkRow[], error: null }),
    ]);
    if (directRes.error) throw new Error("Indeks dokumen belum tersedia.");

    const rowMap = new Map<string, ChunkRow>();
    for (const row of [...(directRes.data || []), ...(partialRes.data || [])]) {
      rowMap.set(`${row.document_id}:${row.revision}:${row.id}`, row);
    }
    if (!rowMap.size && terms.length > 1) {
      const fallback = await findGlobal(terms.join(" OR "));
      if (fallback.error) throw new Error("Indeks dokumen belum tersedia.");
      for (const row of fallback.data || []) {
        rowMap.set(`${row.document_id}:${row.revision}:${row.id}`, row);
      }
    }
    if (!rowMap.size) return [];

    const allRows = [...rowMap.values()];
    const docKeys = [...new Set(allRows.map((r) => r.document_id))].filter((k) =>
      k.startsWith("thesis-"),
    );
    if (!docKeys.length) return [];
    const allPageNums = [...new Set(allRows.map((r) => r.page_number))];

    const [
      { data: docRows, error: docErr },
      { data: versionRows },
      { data: pageRows },
    ] = await Promise.all([
      db
        .from("reader_documents")
        .select("id,collection_id,kind,title,author,active_revision,is_public")
        .in("id", docKeys)
        .eq("kind", "thesis")
        .eq("is_public", true),
      db
        .from("reader_document_versions")
        .select("document_id,id,policy,source_url")
        .in("document_id", docKeys),
      db
        .from("reader_pages")
        .select("document_id,revision,page_number,label")
        .in("document_id", docKeys)
        .in("page_number", allPageNums),
    ]);
    if (docErr || !docRows?.length) return [];

    const activeDocByKey = new Map(
      docRows
        .filter((d) => Boolean(d.active_revision))
        .map((d) => [d.id, d]),
    );
    const activeRows = allRows.filter(
      (r) => activeDocByKey.get(r.document_id)?.active_revision === r.revision,
    );
    if (!activeRows.length) return [];

    const activeKeys = [...new Set(activeRows.map((r) => r.document_id))];

    const versionByDocRev = new Map(
      (versionRows || []).map((v) => [`${v.document_id}:${v.id}`, v]),
    );
    const pageLabelByKey = new Map(
      (pageRows || []).map((p) => [
        `${p.document_id}:${p.revision}:${p.page_number}`,
        p.label,
      ]),
    );

    const verifiedDocInfo = new Map<
      string,
      { collectionId: string; title: string; author: string; topic: string; revision: string }
    >();
    await Promise.all(
      activeKeys.map(async (key) => {
        const d = activeDocByKey.get(key);
        if (!d?.active_revision) return;
        const v = versionByDocRev.get(`${key}:${d.active_revision}`);
        if (!v || v.policy !== READER_POLICY) return;
        const item = context?.allowedTheses
          ? context.allowedTheses.get(d.collection_id) || null
          : await publicCollection("thesis", d.collection_id).catch(() => null);
        if (!item || v.source_url !== sourceUrl(item)) return;
        verifiedDocInfo.set(key, {
          collectionId: d.collection_id,
          title: d.title || item.title,
          author:
            d.author ||
            ("studentName" in item ? item.studentName : ""),
          topic: "topic" in item && item.topic ? item.topic : "",
          revision: d.active_revision,
        });
      }),
    );

    const normalizedQuery = normalizeText(query);
    const methodSignal =
      wantsThesisMethodology(query) ||
      /\b(?:kualitatif|kuantitatif|eksperimen|pengembangan|ptk|tindakan kelas|deskriptif|addie)\b/.test(
        normalizedQuery,
      );

    type ScoredChunk = {
      docKey: string;
      combinedRatio: number;
      score: number;
      source: ReaderSource;
    };
    const scored: ScoredChunk[] = [];
    for (const row of activeRows) {
      const info = verifiedDocInfo.get(row.document_id);
      if (!info || row.revision !== info.revision) continue;
      const pageKey = `${row.document_id}:${row.revision}:${row.page_number}`;
      if (!pageLabelByKey.has(pageKey)) continue;

      const chunkNorm = normalizeText(row.text_content);
      const combinedNorm = normalizeText(
        `${info.title} ${info.author} ${info.topic} ${row.text_content}`,
      );
      const combinedRatio =
        terms.filter((t) => combinedNorm.includes(t)).length / terms.length;
      const chunkRatio =
        terms.filter((t) => chunkNorm.includes(t)).length / terms.length;
      const inContents = /\bdaftar isi\b|\.{5,}/.test(
        row.text_content.toLowerCase(),
      );
      const hasMethodPhrase =
        methodSignal &&
        !inContents &&
        thesisMethodologyPhrases.some((p) => chunkNorm.includes(p));
      const score =
        combinedRatio * 2 +
        chunkRatio +
        (hasMethodPhrase ? 0.5 : 0) -
        (inContents ? 0.4 : 0);

      scored.push({
        docKey: row.document_id,
        combinedRatio,
        score,
        source: {
          id: `${row.document_id}:${row.revision}:${row.id}`,
          title: info.title,
          author: info.author,
          page: row.page_number,
          label: pageLabelByKey.get(pageKey),
          revision: row.revision,
          url: readerUrl("thesis", info.collectionId, row.page_number, row.revision),
          excerpt: row.text_content,
        },
      });
    }

    const minCombined = terms.length <= 2 ? 1 : 0.6;
    const filtered =
      terms.length >= 2 && scored.some((s) => s.combinedRatio >= minCombined)
        ? scored.filter((s) => s.combinedRatio >= minCombined)
        : scored;

    filtered.sort((a, b) => b.score - a.score);

    const byDoc = new Map<string, ScoredChunk[]>();
    for (const entry of filtered) {
      const list = byDoc.get(entry.docKey) || [];
      if (list.length < 2) list.push(entry);
      byDoc.set(entry.docKey, list);
    }

    const picked: ReaderSource[] = [];
    for (let round = 0; round < 2 && picked.length < 6; round++) {
      for (const list of byDoc.values()) {
        if (list[round] && picked.length < 6) {
          picked.push(list[round].source);
        }
      }
    }
    return picked;
  }
  const retrieve = (keywords: string) =>
    db.rpc("reader_retrieve", {
      p_query: keywords,
      p_document: doc?.key || null,
      p_page: page || null,
      p_embedding: embedding ? JSON.stringify(embedding) : null,
    });
  let { data, error } = await retrieve(terms.join(" "));
  if (!error && !data?.length && terms.length > 1) {
    ({ data, error } = await retrieve(terms.join(" OR ")));
  }
  if (error) throw new Error("Indeks dokumen belum tersedia.");
  const result: ReaderSource[] = [];
  const checks = new Map<string, ReaderDocument | null>();
  if (doc) checks.set(doc.key, doc);
  for (const row of data || []) {
    if (row.kind !== "thesis") continue;
    if (context?.allowedTheses && !context.allowedTheses.has(row.collection_id))
      continue;
    if (!checks.has(row.document_id))
      checks.set(
        row.document_id,
        await getReaderDocument("thesis", row.collection_id),
      );
    const verified = checks.get(row.document_id);
    if (!verified || verified.revision !== row.revision) continue;
    result.push({
      id: `${row.document_id}:${row.revision}:${row.id}`,
      title: row.title || verified.title,
      author: row.author || verified.author,
      page: row.page_number,
      label: row.label,
      revision: row.revision,
      url: readerUrl(
        "thesis",
        row.collection_id,
        row.page_number,
        row.revision,
      ),
      excerpt: row.text_content,
    });
  }
  return result;
}
