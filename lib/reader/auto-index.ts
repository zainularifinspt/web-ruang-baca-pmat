import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { Thesis } from "@/lib/types";
import { publicCollection, sourceUrl } from "./catalog";
import { READER_POLICY, readerKey } from "./core";
import { extractOnDemandDocument } from "./on-demand";
import type { ReaderDocument } from "./types";

const persistedRevisions = new Set<string>();
const inFlightPersists = new Map<string, Promise<boolean>>();

function sanitizeText(value: string) {
  return value.replace(/\u0000/g, "");
}

/**
 * Persists an already-extracted, Bab-IV-filtered thesis document into the
 * Supabase reader index tables (`reader_documents`, `reader_document_versions`,
 * `reader_pages`, `reader_chunks`) so both detail-page and global Tama chat
 * can search it instantaneously without re-downloading the PDF.
 */
export async function persistThesisDocumentIndex(
  doc: ReaderDocument,
): Promise<boolean> {
  if (
    doc.kind !== "thesis" ||
    doc.policy !== READER_POLICY ||
    !doc.sourceUrl ||
    !doc.revision ||
    doc.revision === "live" ||
    doc.chunks.length === 0
  ) {
    return false;
  }

  let key: string;
  try {
    key = readerKey("thesis", doc.collectionId);
  } catch {
    return false;
  }

  const dedupeKey = `${key}:${doc.revision}:${doc.sourceUrl}`;
  if (persistedRevisions.has(dedupeKey)) return true;

  const existingPromise = inFlightPersists.get(dedupeKey);
  if (existingPromise) return existingPromise;

  const work = (async () => {
    try {
      const db = createSupabaseAdminClient();

      // Skip if this exact revision & source URL is already active and public.
      const { data: currentDoc, error: checkErr } = await db
        .from("reader_documents")
        .select("active_revision,is_public")
        .eq("id", key)
        .maybeSingle();

      if (checkErr) {
        console.warn("reader_auto_index_skipped", {
          id: doc.collectionId,
          reason: checkErr.message,
        });
        return false;
      }

      if (currentDoc?.is_public && currentDoc.active_revision === doc.revision) {
        const { data: currentVer } = await db
          .from("reader_document_versions")
          .select("source_url,policy")
          .eq("document_id", key)
          .eq("id", doc.revision)
          .maybeSingle();

        if (
          currentVer?.source_url === doc.sourceUrl &&
          currentVer.policy === READER_POLICY
        ) {
          persistedRevisions.add(dedupeKey);
          return true;
        }
      }

      const upsertDoc = await db.from("reader_documents").upsert({
        id: key,
        collection_id: doc.collectionId,
        kind: "thesis",
        title: sanitizeText(doc.title),
        author: sanitizeText(doc.author || ""),
      });
      if (upsertDoc.error) throw new Error(upsertDoc.error.message);

      const upsertVersion = await db.from("reader_document_versions").upsert({
        id: doc.revision,
        document_id: key,
        source_hash: doc.sourceHash,
        source_url: doc.sourceUrl,
        policy: READER_POLICY,
        total_pages: doc.totalPages,
        outline: doc.outline ?? [],
        embedding_ready: false,
        embedding_model: null,
      });
      if (upsertVersion.error) throw new Error(upsertVersion.error.message);

      const pageBatchSize = 100;
      for (let i = 0; i < doc.pages.length; i += pageBatchSize) {
        const batch = doc.pages.slice(i, i + pageBatchSize).map((p) => ({
          document_id: key,
          revision: doc.revision,
          page_number: p.number,
          label: sanitizeText(p.label),
          width: p.width,
          height: p.height,
          text_content: "",
          image: "",
          thumbnail: "",
          hd: "",
          words: [],
          quality: p.quality,
        }));
        const res = await db.from("reader_pages").upsert(batch);
        if (res.error) throw new Error(res.error.message);
      }

      const chunkBatchSize = 100;
      for (let i = 0; i < doc.chunks.length; i += chunkBatchSize) {
        const batch = doc.chunks.slice(i, i + chunkBatchSize).map((c) => ({
          document_id: key,
          revision: doc.revision,
          id: c.id,
          page_number: c.page,
          text_content: sanitizeText(c.text),
          embedding: null,
        }));
        const res = await db.from("reader_chunks").upsert(batch);
        if (res.error) throw new Error(res.error.message);
      }

      // Activate only after all pages and chunks are safely persisted.
      const activate = await db
        .from("reader_documents")
        .update({
          active_revision: doc.revision,
          is_public: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", key);
      if (activate.error) throw new Error(activate.error.message);

      persistedRevisions.add(dedupeKey);
      console.info("reader_auto_indexed_thesis", {
        id: doc.collectionId,
        pages: doc.pages.length,
        chunks: doc.chunks.length,
      });
      return true;
    } catch (error) {
      console.warn("reader_auto_index_failed", {
        id: doc.collectionId,
        reason: error instanceof Error ? error.message : String(error),
      });
      return false;
    } finally {
      inFlightPersists.delete(dedupeKey);
    }
  })();

  inFlightPersists.set(dedupeKey, work);
  return work;
}

export async function indexThesisOnDemand(item: Thesis): Promise<boolean> {
  const pdfUrl = sourceUrl(item);
  if (!pdfUrl) return false;
  const doc = await extractOnDemandDocument(item, pdfUrl);
  if (!doc) return false;
  return persistThesisDocumentIndex(doc);
}

export async function indexThesisOnDemandById(id: string): Promise<boolean> {
  const item = await publicCollection("thesis", id).catch(() => null);
  if (!item || item.type !== "thesis") return false;
  return indexThesisOnDemand(item);
}
