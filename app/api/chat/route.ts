import { after, NextRequest, NextResponse } from "next/server";
import { journalCatalogAnswer } from "@/lib/reader/journals";
import {
  bookExclusionAnswer,
  directSiteKnowledgeAnswer,
  isBookOnlyQuestion,
  retrieveSiteKnowledgeSources,
} from "@/lib/reader/site-knowledge";
import { fetchPublicThesesForChat } from "@/lib/public-cache";
import {
  hasVerifiedCatalogSource,
  isTableOfContentsChunk,
  normalizeText,
  queryTerms,
  thesisMethodologyPhrases,
  wantsThesisMethodology,
} from "@/lib/reader/core";
import {
  getReaderDocument,
  retrieveSources,
  type ThesisRetrievalContext,
} from "@/lib/reader/store";
import { publicCollection } from "@/lib/reader/catalog";
import {
  buildCatalogMetadataSource,
  retrieveOnDemandSources,
} from "@/lib/reader/on-demand";
import { persistThesisDocumentIndex } from "@/lib/reader/auto-index";
import { embedQuestion } from "@/lib/reader/embedding";
import {
  chatSession,
  reserveChat,
  reserveChatBudget,
} from "@/lib/reader/quota";
import {
  answerWithDeepseek,
  isCatalogRequest,
  reservedCost,
} from "@/lib/reader/chat";
import type { Thesis } from "@/lib/types";
import type { ChatResult, ReaderDocument, ReaderSource } from "@/lib/reader/types";

export const runtime = "nodejs";
export const maxDuration = 60;

function notFoundResult(scope?: { kind?: string } | null): ChatResult {
  const message =
    scope?.kind === "thesis"
      ? "Maaf, informasi tersebut tidak ditemukan dalam isi skripsi ini. Tama hanya dapat menjawab berdasarkan isi skripsi yang sedang dibuka."
      : "Maaf, informasi tersebut tidak ditemukan dalam repositori skripsi maupun informasi yang tersedia di Web Ruang Baca PMat.";
  return {
    paragraphs: [message],
    sources: [],
    status: "not_found",
  };
}

function mergeSources(
  siteSources: ReaderSource[],
  pdfSources: ReaderSource[],
  catalogSources: ReaderSource[],
  limit = 8,
): ReaderSource[] {
  const merged = new Map<string, ReaderSource>();
  for (const s of siteSources) {
    if (merged.size < limit) merged.set(s.id, s);
  }
  const maxLen = Math.max(pdfSources.length, catalogSources.length);
  for (let i = 0; i < maxLen && merged.size < limit; i++) {
    if (pdfSources[i] && !merged.has(pdfSources[i].id)) {
      merged.set(pdfSources[i].id, pdfSources[i]);
    }
    if (merged.size >= limit) break;
    if (catalogSources[i] && !merged.has(catalogSources[i].id)) {
      merged.set(catalogSources[i].id, catalogSources[i]);
    }
  }
  return [...merged.values()];
}

async function bodyJson(request: Request) {
  if (!request.body) throw Error("Pertanyaan belum diisi.");
  const reader = request.body.getReader();
  let size = 0;
  let text = "";
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16000) {
      await reader.cancel();
      throw Error("Pesan terlalu panjang.");
    }
    text += decoder.decode(value, { stream: true });
  }
  text += decoder.decode();
  return JSON.parse(text);
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin)
    return NextResponse.json(
      { error: "Permintaan tidak diizinkan." },
      { status: 403 },
    );
  let session: { id: string; cookie: string } | undefined;
  const reply = (data: unknown, status = 200) => {
    const r = NextResponse.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
    if (session)
      r.cookies.set("rb-chat", session.cookie, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 86400,
      });
    return r;
  };
  try {
    if (!request.headers.get("content-type")?.includes("application/json"))
      return reply({ error: "Format pesan tidak didukung." }, 415);
    let body;
    try {
      body = await bodyJson(request);
    } catch {
      return reply({ error: "Pesan tidak valid atau terlalu panjang." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return reply({ error: "Pesan tidak valid." }, 400);
    const question =
      typeof body.message === "string" ? body.message.trim() : "";
    if (question.length < 2 || question.length > 1200)
      return reply({ error: "Gunakan pertanyaan 2–1.200 karakter." }, 400);
    const history = Array.isArray(body.history)
      ? body.history
          .slice(-4)
          .filter(
            (h: unknown) =>
              h &&
              typeof h === "object" &&
              ["user", "assistant"].includes((h as { role: string }).role) &&
              typeof (h as { content: unknown }).content === "string",
          )
          .map((h: { role: string; content: string }) => ({
            role: h.role,
            content: h.content.slice(0, 800),
          }))
      : [];
    const scope = body.scope;
    if (scope) {
      if (
        typeof scope !== "object" ||
        Array.isArray(scope) ||
        typeof scope.id !== "string"
      )
        return reply({ error: "Konteks dokumen tidak valid." }, 400);
      if (scope.kind === "book")
        return reply(
          { error: "Asisten AI Tama tidak diaktifkan untuk koleksi buku." },
          400,
        );
      if (scope.kind !== "thesis")
        return reply({ error: "Konteks dokumen tidak valid." }, 400);
    }

    session = await chatSession(request.cookies.get("rb-chat")?.value);
    const network =
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("cf-connecting-ip")?.trim() ||
      request.headers.get("x-real-ip")?.trim() ||
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local-network";

    const instantAnswer = !scope
      ? (isBookOnlyQuestion(question) ? bookExclusionAnswer() : null) ||
        journalCatalogAnswer(question) ||
        directSiteKnowledgeAnswer(question)
      : null;

    if (instantAnswer) {
      const requestQuota = await reserveChat(session.id, network, 0);
      if (!requestQuota.ok)
        return reply(
          {
            error:
              "Batas pertanyaan tercapai. Silakan coba kembali nanti; katalog dan pencarian isi tetap tersedia.",
          },
          429,
        );
      return reply({
        ...instantAnswer,
        remaining: requestQuota.remaining,
      });
    }

    const [requestQuota, preloadedDoc, preloadedTheses] = await Promise.all([
      reserveChat(session.id, network, 0),
      scope
        ? getReaderDocument("thesis", scope.id).catch(() => null)
        : Promise.resolve(null),
      !scope
        ? fetchPublicThesesForChat().catch(() => ({
            theses: [] as Thesis[],
            error: "skip",
          }))
        : Promise.resolve(null),
    ]);

    if (!requestQuota.ok)
      return reply(
        {
          error:
            "Batas pertanyaan tercapai. Silakan coba kembali nanti; katalog dan pencarian isi tetap tersedia.",
        },
        429,
      );

    let doc = preloadedDoc;
    let scopedItem: Thesis | null = null;
    if (scope) {
      if (doc) {
        if (scope.revision && doc.revision !== scope.revision)
          return reply(
            {
              error:
                "Dokumen belum siap atau sudah berubah. Buka ulang pembaca.",
            },
            409,
          );
        if (
          scope.page !== undefined &&
          (!Number.isInteger(scope.page) ||
            !doc.pages.some((p) => p.number === scope.page))
        )
          return reply(
            { error: "Halaman tidak tersedia untuk pertanyaan ini." },
            400,
          );
      } else if (scope.revision) {
        return reply(
          {
            error: "Dokumen belum siap atau sudah berubah. Buka ulang pembaca.",
          },
          409,
        );
      } else {
        const fetched = await publicCollection("thesis", scope.id);
        if (!fetched || fetched.type !== "thesis")
          return reply({ error: "Dokumen tidak ditemukan." }, 404);
        scopedItem = fetched;
      }
    }

    let siteSources: ReaderSource[] = [];
    let catalogSources: ReaderSource[] = [];
    const normalizedQuestion = normalizeText(question);
    const isCatalogQuery = !scope && isCatalogRequest(normalizedQuestion);
    let namedItem: Thesis | undefined;
    let retrievalContext: ThesisRetrievalContext | undefined;

    if (!scope) {
      const verifiedTheses =
        preloadedTheses && !preloadedTheses.error
          ? preloadedTheses.theses.filter((item) =>
              hasVerifiedCatalogSource(item),
            )
          : [];

      siteSources = retrieveSiteKnowledgeSources(question, {
        thesisCount: verifiedTheses.length || undefined,
      });

      if (verifiedTheses.length > 0) {
        const allowedTheses = new Map(verifiedTheses.map((t) => [t.id, t]));
        const terms = queryTerms(question);
        const named = verifiedTheses.filter((item) => {
          const title = normalizeText(item.title);
          return (
            title.length >= 12 &&
            ` ${normalizedQuestion} `.includes(` ${title} `)
          );
        });
        if (named.length === 1) {
          namedItem = named[0];
        } else {
          const namedByAuthor = verifiedTheses.filter((item) => {
            const author = normalizeText(item.studentName);
            return (
              author.length >= 6 &&
              ` ${normalizedQuestion} `.includes(` ${author} `)
            );
          });
          if (namedByAuthor.length === 1) namedItem = namedByAuthor[0];
        }

        const partialCandidates: NonNullable<
          ThesisRetrievalContext["partialCandidates"]
        > = [];

        if (terms.length > 0) {
          const minCatalogScore = terms.length <= 2 ? 1 : 0.6;
          const evaluated = (namedItem ? [namedItem] : verifiedTheses).map(
            (item, idx) => {
              const source = buildCatalogMetadataSource(item, idx);
              const hay = normalizeText(source.excerpt);
              const matchedTerms = terms.filter((t) => hay.includes(t));
              const missingTerms = terms.filter((t) => !hay.includes(t));
              const score = matchedTerms.length / terms.length;
              if (
                !namedItem &&
                terms.length >= 2 &&
                matchedTerms.length > 0 &&
                missingTerms.length > 0
              ) {
                partialCandidates.push({
                  thesisId: item.id,
                  missingTerms,
                });
              }
              return { source, score, itemId: item.id };
            },
          );

          catalogSources = evaluated
            .filter((m) => namedItem || m.score >= minCatalogScore)
            .sort((a, b) => b.score - a.score)
            .slice(0, 6)
            .map(({ source, itemId }) => ({
              ...source,
              id: `catalog-thesis-${itemId}`,
            }));
        }

        retrievalContext = {
          allowedTheses,
          partialCandidates,
        };
      }
    }

    const asksAnalyticalOrMethod =
      /\b(?:siapa|berapa|metode|metodologi|kualitatif|kuantitatif|eksperimen|pengembangan|ptk|pembimbing|abstrak|hasil|kesimpulan|isi|ringkas|ringkasan|tujuan|rumusan|sampel|subjek|instrumen|desain|pendekatan|variabel|temuan|membahas)\b/.test(
        normalizedQuestion,
      );

    if (
      isCatalogQuery &&
      !asksAnalyticalOrMethod &&
      !siteSources.length &&
      catalogSources.length
    ) {
      return reply({
        paragraphs: [
          "Berikut skripsi di Ruang Baca PMat yang cocok dengan kata kunci Anda. Pilih sumber untuk melihat detail dan membacanya.",
        ],
        sources: catalogSources.slice(0, 4),
        status: "answered",
        remaining: requestQuota.remaining,
      });
    }

    if (namedItem && !scope) {
      doc = await getReaderDocument("thesis", namedItem.id).catch(() => null);
      if (!doc) scopedItem = namedItem;
    }

    const retrievalQuery = namedItem
      ? normalizedQuestion
          .replace(normalizeText(namedItem.title), " ")
          .replace(normalizeText(namedItem.studentName), " ")
          .replace(/\s+/g, " ")
          .trim() || question
      : question;
    const thesisMethod =
      (doc?.kind === "thesis" || scopedItem?.type === "thesis") &&
      wantsThesisMethodology(retrievalQuery);
    const embedding = await embedQuestion(
      thesisMethod
        ? "jenis dan desain penelitian pada Bab III"
        : retrievalQuery,
    );

    const pureSiteQuestion =
      !scope &&
      !namedItem &&
      siteSources.length > 0 &&
      !catalogSources.length &&
      !/\b(?:skripsi|tugas akhir|abstrak|metode|kualitatif|kuantitatif|eksperimen|pengembangan)\b/.test(
        normalizedQuestion,
      );

    const schedulePersist = (extractedDoc: ReaderDocument) => {
      if (extractedDoc.kind !== "thesis" || !extractedDoc.chunks.length) return;
      try {
        after(async () => {
          await persistThesisDocumentIndex(extractedDoc).catch(() => false);
        });
      } catch {
        void persistThesisDocumentIndex(extractedDoc).catch(() => false);
      }
    };

    let pdfSources: ReaderSource[] = [];
    let resolvedDocThesis: Thesis | null = namedItem || null;
    if (scopedItem) {
      pdfSources = await retrieveOnDemandSources(
        scopedItem,
        retrievalQuery,
        embedding,
        scope?.page,
        schedulePersist,
      );
    } else if (!pureSiteQuestion) {
      try {
        pdfSources = await retrieveSources(
          retrievalQuery,
          doc,
          embedding,
          scope?.page,
          doc ? undefined : retrievalContext,
        );
      } catch {
        if (scope && !doc)
          return reply(
            {
              error:
                "Indeks sumber belum siap. Silakan gunakan katalog sementara.",
            },
            503,
          );
      }

      if (doc?.kind === "thesis" && scope?.page === undefined) {
        const hasMethodEvidence =
          !thesisMethod ||
          pdfSources.some((s) => {
            if (isTableOfContentsChunk(s.excerpt)) return false;
            const norm = normalizeText(s.excerpt);
            return (
              thesisMethodologyPhrases.some((phrase) => norm.includes(phrase)) ||
              (/\babstrak\b/.test(norm) && /\bpenelitian\b/.test(norm))
            );
          });

        if (pdfSources.length === 0 || !hasMethodEvidence) {
          if (!resolvedDocThesis) {
            const fetched = await publicCollection("thesis", doc.collectionId).catch(
              () => null,
            );
            if (fetched?.type === "thesis") resolvedDocThesis = fetched;
          }
          if (resolvedDocThesis) {
            const onDemand = await retrieveOnDemandSources(
              resolvedDocThesis,
              retrievalQuery,
              embedding,
              undefined,
              schedulePersist,
            );
            const liveChunks = onDemand.filter((s) => s.page !== undefined);
            if (liveChunks.length > 0) {
              pdfSources = [...liveChunks, ...pdfSources].slice(0, 6);
            }
          }
        }
      } else if (
        !scope &&
        !doc &&
        asksAnalyticalOrMethod &&
        retrievalContext?.allowedTheses
      ) {
        // Fallback for newly uploaded theses not yet in reader_documents when asked from global chat
        const allowed = retrievalContext.allowedTheses;
        const coveredIds = new Set(
          pdfSources
            .map((s) => s.id.match(/^thesis-([^:]+):/)?.[1])
            .filter((id): id is string => Boolean(id)),
        );
        const candidateIds = [
          ...catalogSources
            .map((s) => s.id.replace(/^catalog-thesis-/, ""))
            .filter((id) => id && !coveredIds.has(id)),
          ...(pdfSources.length < 3
            ? (retrievalContext.partialCandidates ?? [])
                .map((c) => c.thesisId)
                .filter((id) => id && !coveredIds.has(id))
            : []),
        ];
        const uniqueUnindexed = [...new Set(candidateIds)]
          .map((id) => allowed.get(id))
          .filter((item): item is Thesis => Boolean(item))
          .slice(0, 2);

        if (uniqueUnindexed.length > 0) {
          const liveResults = await Promise.all(
            uniqueUnindexed.map((candidate) =>
              retrieveOnDemandSources(
                candidate,
                retrievalQuery,
                embedding,
                undefined,
                schedulePersist,
              ),
            ),
          );
          const liveChunks = liveResults
            .flat()
            .filter((s) => s.page !== undefined);
          if (liveChunks.length > 0) {
            pdfSources = [...liveChunks, ...pdfSources].slice(0, 6);
          }
        }
      }
    }

    if (doc?.kind === "thesis" && scope?.page === undefined && !namedItem) {
      if (!resolvedDocThesis) {
        const fetched = await publicCollection("thesis", doc.collectionId).catch(
          () => null,
        );
        if (fetched?.type === "thesis") resolvedDocThesis = fetched;
      }
      if (resolvedDocThesis) {
        catalogSources.push({
          ...buildCatalogMetadataSource(resolvedDocThesis),
          id: `catalog-thesis-${resolvedDocThesis.id}`,
        });
      }
    }

    const sources = mergeSources(siteSources, pdfSources, catalogSources, 8);

    if (
      thesisMethod &&
      !sources.some(
        (source) =>
          source.page || /Abstrak: (?!-\s*$).{30,}/.test(source.excerpt),
      )
    )
      return reply({
        paragraphs: [
          "Saya belum menemukan bagian metode atau abstrak yang bisa ditelusuri pada skripsi ini.",
        ],
        sources: [],
        status: "not_found",
        remaining: requestQuota.remaining,
      });

    if (!sources.length)
      return reply({
        ...notFoundResult(scope),
        remaining: requestQuota.remaining,
      });

    if (!process.env.DEEPSEEK_API_KEY) {
      if (!scope && siteSources.length) {
        return reply({
          paragraphs: [siteSources[0].excerpt],
          sources: [siteSources[0]],
          status: "answered",
          remaining: requestQuota.remaining,
        });
      }
      if (isCatalogQuery && catalogSources.length) {
        return reply({
          paragraphs: [
            "Berikut skripsi di Ruang Baca PMat yang cocok dengan kata kunci Anda. Pilih sumber untuk melihat detail dan membacanya.",
          ],
          sources: catalogSources.slice(0, 4),
          status: "answered",
          remaining: requestQuota.remaining,
        });
      }
      return reply(
        {
          error:
            "Asisten AI belum diaktifkan. Pencarian koleksi, pencarian isi, dan pembaca tetap dapat digunakan.",
        },
        503,
      );
    }

    // Strict Web Ruang Baca only: general guidance outside website sources is always disabled.
    const allowGuidance = false;
    const budget = await reserveChatBudget(
      reservedCost(question, sources, history, allowGuidance),
    );
    if (!budget)
      return reply(
        {
          error:
            "Kuota layanan AI hari ini telah tercapai. Pembaca dan pencarian isi tetap tersedia.",
        },
        429,
      );

    const answer = await answerWithDeepseek(
      question,
      sources,
      history,
      allowGuidance,
    );
    if (answer)
      return reply({
        ...answer,
        status: "answered",
        remaining: requestQuota.remaining,
      });

    if (isCatalogQuery && catalogSources.length)
      return reply({
        paragraphs: [
          "Berikut skripsi di Ruang Baca PMat yang cocok dengan kata kunci Anda. Pilih sumber untuk melihat detail dan membacanya.",
        ],
        sources: catalogSources.slice(0, 4),
        status: "answered",
        remaining: requestQuota.remaining,
      });

    return reply({
      ...notFoundResult(scope),
      remaining: requestQuota.remaining,
    });
  } catch (error) {
    return reply(
      {
        error:
          error instanceof Error ? error.message : "Layanan belum tersedia.",
      },
      503,
    );
  }
}
