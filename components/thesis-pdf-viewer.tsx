"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Eye, RotateCw, X, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChatLauncher } from "@/components/reader/chat-launcher";
import { SHOW_TAMA_CHAT } from "@/components/reader/chat-visibility";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { isCloudflareWorkerOrR2Url, resolveThesisPdfUrl } from "@/lib/thesis-pdf";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";

const MIN_PDF_ZOOM = 0.75;
const MAX_PDF_ZOOM = 2.5;
const PDF_ZOOM_STEP = 0.15;
const PDF_RANGE_CHUNK_SIZE = 512 * 1024;
const MAX_PAGE_BASE_WIDTH = 900;
const MAX_RENDERED_PAGE_WIDTH = 1800;
const MAX_CANVAS_PIXELS = 4_000_000;
const MAX_CANVAS_PIXEL_RATIO = 1.5;
const MAX_CONCURRENT_PAGE_RENDERS = 2;

type QueuedPageRender = {
  cancelled: boolean;
  run: () => Promise<void>;
};

let activePageRenders = 0;
const pageRenderQueue: QueuedPageRender[] = [];

type ThesisPdfViewerProps = {
  thesisId: string;
  initialPage?: number;
  pdfUrl?: string;
  pdfR2?: string;
  pdfFilename?: string;
  studentName?: string;
};

export function ThesisPdfViewer({ thesisId, initialPage, pdfUrl, pdfR2, studentName }: ThesisPdfViewerProps) {
  const chosenPdfUrl = (pdfR2 && pdfR2.trim()) ? pdfR2.trim() : pdfUrl;
  const resolvedPdfUrl = resolveThesisPdfUrl(chosenPdfUrl);
  const [open, setOpen] = useState(Boolean(initialPage));
  const [readerContainer, setReaderContainer] = useState<HTMLDivElement | null>(null);
  const readerTitle = studentName ? `File Skripsi - ${studentName}` : "File Skripsi";
  const resolvedReaderPdfUrl = resolvedPdfUrl ? readerPdfUrl(resolvedPdfUrl) : "";

  useEffect(() => {
    if (!open || !resolvedPdfUrl) return;

    const warmup = window.setTimeout(() => {
      void import("@/lib/pdfjs-browser").then(({ loadPdfJs }) => loadPdfJs());
    }, 250);

    return () => window.clearTimeout(warmup);
  }, [open, resolvedPdfUrl]);

  if (!resolvedPdfUrl) {
    return <p className="text-sm leading-6 text-slate-500">File PDF belum tersedia.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              type="button"
              className="w-full sm:w-auto rounded-2xl border border-red-300/70 bg-red-600 px-6 py-2.5 font-semibold text-white shadow-[0_12px_24px_rgba(16,185,129,0.25)] hover:bg-red-500 hover:shadow-[0_16px_32px_rgba(16,185,129,0.35)] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
            >
              <Eye className="size-4 shrink-0" />
              Lihat PDF
            </Button>
          </DialogTrigger>
          <DialogContent ref={setReaderContainer} hideCloseButton className="left-0 top-0 h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex flex-col gap-0 overflow-hidden rounded-none border-0 p-0 bg-slate-100">
            <PdfCanvasReader
              active={open}
              initialPage={initialPage}
              pdfUrl={resolvedReaderPdfUrl}
              title={readerTitle}
              studentName={studentName}
            />
            {SHOW_TAMA_CHAT && open && readerContainer && (
              <ChatLauncher thesisId={thesisId} portalContainer={readerContainer} />
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

function readerPdfUrl(value: string) {
  if (!value) return "";

  // Jika URL berupa proxy, periksa target di dalamnya
  if (value.startsWith("/api/theses/pdf/proxy")) {
    try {
      const parsed = new URL(value, "http://localhost");
      const target = parsed.searchParams.get("url");
      if (target) {
        const targetUrl = new URL(target);
        const targetHost = targetUrl.hostname.toLowerCase();
        if (
          targetHost.endsWith(".workers.dev") ||
          targetHost.endsWith(".r2.dev") ||
          targetHost.endsWith(".r2.cloudflarestorage.com")
        ) {
          return target;
        }
      }
    } catch {}
    return value;
  }

  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();

    if (
      host === "ruangbaca-pdf.zainularifin9195.workers.dev" ||
      host.endsWith(".workers.dev") ||
      host.endsWith(".r2.dev") ||
      host.endsWith(".r2.cloudflarestorage.com")
    ) {
      return value;
    }
  } catch {}

  return `/api/theses/pdf/proxy?url=${encodeURIComponent(value)}`;
}

function PdfCanvasReader({
  active,
  initialPage,
  pdfUrl,
  title,
  studentName,
}: {
  active: boolean;
  initialPage?: number;
  pdfUrl: string;
  title: string;
  studentName?: string;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [hiddenPageNumbers, setHiddenPageNumbers] = useState<Set<number>>(() => new Set());
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("Memuat file PDF...");
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [inputPage, setInputPage] = useState("1");
  const [pageBaseWidth, setPageBaseWidth] = useState(820);
  const containerRef = useRef<HTMLDivElement>(null);
  const gestureScaleRef = useRef(1);
  const pendingScrollRatioRef = useRef<{
    pageNumber: number;
    ratioY: number;
    ratioX: number;
    viewportFocalY: number;
    viewportFocalX: number;
  } | null>(null);

  const zoomPercent = Math.round(zoom * 100);

  const captureScrollRatio = useCallback((focalX?: number, focalY?: number) => {
    // Guard dihapus agar focal point selalu ter-capture ulang saat zoom cepat

    const container = containerRef.current;
    if (!container || container.scrollWidth <= 0 || container.scrollHeight <= 0) return;

    const pageElement = window.document.getElementById(`pdf-page-${currentPage}`);
    if (!pageElement) return;

    const containerRect = container.getBoundingClientRect();
    const pageRect = pageElement.getBoundingClientRect();
    if (pageRect.height <= 0 || pageRect.width <= 0) return;

    const absCenterY = focalY !== undefined ? focalY : containerRect.top + container.clientHeight / 2;
    const absCenterX = focalX !== undefined ? focalX : containerRect.left + container.clientWidth / 2;

    const ratioY = (absCenterY - pageRect.top) / pageRect.height;
    const ratioX = (absCenterX - pageRect.left) / pageRect.width;

    pendingScrollRatioRef.current = {
      pageNumber: currentPage,
      ratioY,
      ratioX,
      viewportFocalY: absCenterY - containerRect.top,
      viewportFocalX: absCenterX - containerRect.left,
    };
  }, [currentPage]);

  const updateZoom = useCallback((nextZoom: number | ((currentZoom: number) => number), focalX?: number, focalY?: number) => {
    captureScrollRatio(focalX, focalY);
    setZoom((currentZoom) => {
      const resolvedZoom = typeof nextZoom === "function" ? nextZoom(currentZoom) : nextZoom;
      return clampZoom(resolvedZoom);
    });
  }, [captureScrollRatio]);

  const zoomIn = useCallback(() => {
    updateZoom((currentZoom) => currentZoom + PDF_ZOOM_STEP);
  }, [updateZoom]);

  const zoomOut = useCallback(() => {
    updateZoom((currentZoom) => currentZoom - PDF_ZOOM_STEP);
  }, [updateZoom]);

  const resetZoom = useCallback(() => {
    updateZoom(1);
  }, [updateZoom]);

  useLayoutEffect(() => {
    const scrollInfo = pendingScrollRatioRef.current;
    const container = containerRef.current;
    if (!scrollInfo || !container) return;

    const pageElement = window.document.getElementById(`pdf-page-${scrollInfo.pageNumber}`);
    if (!pageElement) {
      pendingScrollRatioRef.current = null;
      return;
    }

    let isCancelled = false;
    const applyScroll = () => {
      if (isCancelled || !container) return;
      
      // Kalkulasi offset absolut dari elemen halaman terhadap container
      // Loop ini memastikan posisi selalu 100% akurat walau ada perubahan CSS flex/relative di tengah-tengah DOM
      let pageTop = 0;
      let pageLeft = 0;
      let currentElement: HTMLElement | null = pageElement;
      
      while (currentElement && currentElement !== container) {
        pageTop += currentElement.offsetTop;
        pageLeft += currentElement.offsetLeft;
        currentElement = currentElement.offsetParent as HTMLElement;
      }

      const pageHeight = pageElement.offsetHeight;
      const pageWidth = pageElement.offsetWidth;

      const targetScrollTop = pageTop + (pageHeight * scrollInfo.ratioY) - scrollInfo.viewportFocalY;
      const targetScrollLeft = pageLeft + (pageWidth * scrollInfo.ratioX) - scrollInfo.viewportFocalX;

      container.scrollTop = targetScrollTop;
      container.scrollLeft = targetScrollLeft;
    };

    applyScroll();
    
    // Fallback untuk memastikan reflow selesai
    let timeoutId: NodeJS.Timeout;
    const frameId = requestAnimationFrame(() => {
      applyScroll();
      timeoutId = setTimeout(() => {
        applyScroll();
        if (!isCancelled) {
          pendingScrollRatioRef.current = null;
        }
      }, 100);
    });

    return () => {
      isCancelled = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timeoutId);
    };
  }, [zoom, pageBaseWidth]);

  useEffect(() => {
    if (!active) return;

    let isCancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;
    let loadedDocument: PDFDocumentProxy | null = null;

    async function loadPdf() {
      setIsLoading(true);
      setLoadingMessage("Memuat file PDF...");
      setError("");
      setDocument(null);
      setHiddenPageNumbers(new Set());
      setLoadingProgress(0);

      try {
        const { loadPdfJs } = await import("@/lib/pdfjs-browser");
        const pdfjs = await loadPdfJs();

        const isDirectR2 = isCloudflareWorkerOrR2Url(pdfUrl);

        const documentOptions = {
          url: pdfUrl,
          httpHeaders: isDirectR2
            ? {}
            : {
                "X-PDF-Canvas-Reader": "1",
              },
          withCredentials: false,
          disableWorker: true,
          rangeChunkSize: PDF_RANGE_CHUNK_SIZE,
          cMapPacked: true,
          useSystemFonts: true,
        };

        const originalWorker = typeof window !== "undefined" ? window.Worker : undefined;
        if (typeof window !== "undefined") {
          try {
            // @ts-expect-error Temporarily disable the browser worker for this PDF renderer.
            window.Worker = undefined;
          } catch {}
        }
        try {
          loadingTask = pdfjs.getDocument(documentOptions as Parameters<typeof pdfjs.getDocument>[0]);
        } finally {
          if (typeof window !== "undefined" && originalWorker) {
            try {
              window.Worker = originalWorker;
            } catch {}
          }
        }
        loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
          if (!total || isCancelled) return;

          setLoadingProgress(Math.min(99, Math.round((loaded / total) * 100)));
        };
        loadedDocument = await loadingTask.promise;

        if (!isCancelled) {
          setLoadingMessage("Menyiapkan PDF tanpa Bab IV...");
          const nextHiddenPageNumbers = await detectChapterFourPages(loadedDocument);
          if (isCancelled) {
            loadedDocument.destroy();
            return;
          }

          setLoadingProgress(100);
          setHiddenPageNumbers(nextHiddenPageNumbers);
          setDocument(loadedDocument);
        } else {
          loadedDocument.destroy();
        }
      } catch (caughtError) {
        if (!isCancelled) {
          setError(
            caughtError instanceof Error
              ? caughtError.message
              : "File PDF belum dapat ditampilkan.",
          );
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadPdf();

    return () => {
      isCancelled = true;
      loadingTask?.destroy();
      loadedDocument?.destroy();
    };
  }, [active, pdfUrl]);

  useEffect(() => {
    if (!active || !document || !initialPage || hiddenPageNumbers.has(initialPage)) return;
    const frame = window.requestAnimationFrame(() => {
      containerRef.current?.querySelector<HTMLElement>(`[data-page-number="${initialPage}"]`)
        ?.scrollIntoView({ block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active, document, hiddenPageNumbers, initialPage]);

  useEffect(() => {
    if (!document || !containerRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const pageStr = entry.target.getAttribute("data-page-number");
            if (pageStr) {
              const page = parseInt(pageStr, 10);
              setCurrentPage(page);
              setInputPage(String(page));
            }
          }
        });
      },
      {
        root: containerRef.current,
        threshold: 0.4,
      }
    );

    // Timeout ensures elements are rendered before observing
    const timeout = setTimeout(() => {
      if (containerRef.current) {
        const elements = containerRef.current.querySelectorAll(".pdf-page");
        elements.forEach((el) => observer.observe(el));
      }
    }, 100);

    return () => {
      clearTimeout(timeout);
      observer.disconnect();
    };
  }, [document, hiddenPageNumbers, zoom, rotation]);

  useEffect(() => {
    if (!document) return;

    const container = containerRef.current;
    if (!container) return;

    const updateReaderMeasurements = () => {
      const nextBaseWidth = Math.max(
        280,
        Math.min(MAX_PAGE_BASE_WIDTH, container.clientWidth - (container.clientWidth < 640 ? 32 : 96)),
      );

      setPageBaseWidth(Math.round(nextBaseWidth));
    };

    updateReaderMeasurements();
    const resizeObserver = new ResizeObserver(updateReaderMeasurements);
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
    };
  }, [document, zoom, rotation]);

  useEffect(() => {
    if (!document) return;

    const container = containerRef.current;
    if (!container) return;

    function handleWheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) return;

      event.preventDefault();
      const direction = event.deltaY < 0 ? 1 : -1;
      const sensitivity = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 0.004 : 0.08;
      const delta = Math.min(0.22, Math.abs(event.deltaY) * sensitivity);
      updateZoom((currentZoom) => currentZoom + direction * delta, event.clientX, event.clientY);
    }

    function handleGestureStart(event: Event) {
      event.preventDefault();
      gestureScaleRef.current = 1;
    }

    function handleGestureChange(event: Event) {
      event.preventDefault();
      const gestureEvent = event as Event & { scale?: number; clientX?: number; clientY?: number };
      const nextScale = gestureEvent.scale ?? 1;
      const scaleDelta = nextScale - gestureScaleRef.current;

      if (Math.abs(scaleDelta) >= 0.01) {
        updateZoom((currentZoom) => currentZoom + scaleDelta * 0.35, gestureEvent.clientX, gestureEvent.clientY);
        gestureScaleRef.current = nextScale;
      }
    }

    container.addEventListener("wheel", handleWheel, { passive: false });
    container.addEventListener("gesturestart", handleGestureStart, { passive: false });
    container.addEventListener("gesturechange", handleGestureChange, { passive: false });

    return () => {
      container.removeEventListener("wheel", handleWheel);
      container.removeEventListener("gesturestart", handleGestureStart);
      container.removeEventListener("gesturechange", handleGestureChange);
    };
  }, [document, updateZoom]);

  const visiblePageNumbers = document
    ? Array.from({ length: document.numPages }, (_, index) => index + 1)
        .filter((pageNumber) => !hiddenPageNumbers.has(pageNumber))
    : [];

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden select-none bg-slate-200"
      onKeyDown={(event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
          event.preventDefault();
        }
      }}
      onContextMenu={(event) => event.preventDefault()}
      onCopy={(event) => event.preventDefault()}
      onCut={(event) => event.preventDefault()}
      onSelect={(event) => event.preventDefault()}
      onSelectCapture={(event) => event.preventDefault()}
    >
      {/* Top Unified Header: Left (Info), Center (Controls), Right (Close Button) */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 border-b border-slate-200 bg-white px-3 sm:px-6 py-2 sm:py-2.5 select-none shrink-0 z-20 shadow-2xs">
        {/* Left Column: Title & Student Name */}
        <DialogHeader className="min-w-0 space-y-0.5 text-left justify-self-start">
          <DialogTitle className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
            File Skripsi
          </DialogTitle>
          <DialogDescription className="text-[11px] sm:text-xs text-slate-500 truncate max-w-[120px] xs:max-w-[180px] sm:max-w-xs md:max-w-sm font-normal">
            {studentName || "Nama mahasiswa belum tercatat"}
          </DialogDescription>
        </DialogHeader>

        {/* Center Column: Buttons (Page, Zoom, Rotate) - Berada persis di tengah */}
        <div className="flex items-center justify-center justify-self-center">
          {document ? (
            <div className="flex items-center gap-1 sm:gap-2">
              {/* Page Navigation */}
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/90 px-2 py-0.5 sm:py-1 shadow-2xs">
                <input
                  type="text"
                  className="h-6 w-8 sm:h-7 sm:w-10 rounded-lg border border-slate-200 bg-white text-center text-xs font-bold text-slate-800 outline-none transition-colors focus:border-red-500 focus:ring-1 focus:ring-red-500 shadow-2xs"
                  value={inputPage}
                  onChange={(e) => setInputPage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      const newPage = parseInt(inputPage, 10);
                      if (newPage >= 1 && newPage <= document.numPages && !hiddenPageNumbers.has(newPage)) {
                        const element = window.document.getElementById(`pdf-page-${newPage}`);
                        if (element) {
                          element.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      } else {
                        setInputPage(String(currentPage));
                      }
                    }
                  }}
                  onBlur={() => {
                    const newPage = parseInt(inputPage, 10);
                    if (newPage >= 1 && newPage <= document.numPages && !hiddenPageNumbers.has(newPage)) {
                      const element = window.document.getElementById(`pdf-page-${newPage}`);
                      if (element) {
                        element.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    } else {
                      setInputPage(String(currentPage));
                    }
                  }}
                  aria-label="Nomor halaman"
                />
                <span className="text-[11px] sm:text-xs font-semibold text-slate-500 tabular-nums">
                  / {document.numPages}
                </span>
              </div>

              <div className="hidden sm:block h-4 w-px bg-slate-200" />

              {/* Zoom Controls */}
              <div className="flex items-center gap-0.5 sm:gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="size-7 sm:size-8 rounded-xl p-0 hover:bg-slate-100 hover:text-slate-900 border-slate-200 shadow-2xs cursor-pointer"
                  onClick={zoomOut}
                  disabled={zoom <= MIN_PDF_ZOOM}
                  aria-label="Zoom out"
                  title="Zoom out (Ctrl/Cmd + -)"
                >
                  <ZoomOut className="size-3.5" />
                </Button>
                <span className="min-w-9 sm:min-w-11 text-center text-[11px] sm:text-xs font-bold text-slate-700 tabular-nums">
                  {zoomPercent}%
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="size-7 sm:size-8 rounded-xl p-0 hover:bg-slate-100 hover:text-slate-900 border-slate-200 shadow-2xs cursor-pointer"
                  onClick={zoomIn}
                  disabled={zoom >= MAX_PDF_ZOOM}
                  aria-label="Zoom in"
                  title="Zoom in (Ctrl/Cmd + +)"
                >
                  <ZoomIn className="size-3.5" />
                </Button>
              </div>

              <div className="hidden sm:block h-4 w-px bg-slate-200" />

              {/* Rotate Button */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 sm:h-8 px-2 sm:px-2.5 text-xs font-semibold rounded-xl gap-1 hover:bg-slate-100 hover:text-slate-900 border-slate-200 shadow-2xs cursor-pointer"
                onClick={() => setRotation((currentRotation) => (currentRotation + 180) % 360)}
                aria-label="Putar halaman"
                title="Putar halaman"
              >
                <RotateCw className="size-3.5 text-slate-600" />
                <span className="hidden sm:inline">Putar</span>
              </Button>
            </div>
          ) : null}
        </div>

        {/* Right Column: Tombol Keluar (X) Bulat Berbingkai */}
        <div className="flex items-center justify-end justify-self-end">
          <DialogClose asChild>
            <button
              type="button"
              className="flex size-8 sm:size-9 items-center justify-center rounded-full border border-slate-250/90 bg-white text-slate-600 transition-all duration-200 hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer shadow-2xs group"
              aria-label="Tutup dan keluar dari viewer"
              title="Keluar (Esc)"
            >
              <X className="size-4 sm:size-4.5 transition-transform duration-200 group-hover:scale-110" />
              <span className="sr-only">Keluar</span>
            </button>
          </DialogClose>
        </div>
      </div>

      {/* Main Content Area: Loading, Error, or Scrollable Pages */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-slate-200">
        {isLoading ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm font-medium text-slate-500">
            <div className="w-full max-w-sm space-y-3">
              <div>
                <p>{loadingMessage}</p>
                <p className="mt-1 text-xs font-normal text-slate-400">
                  PDF dirender sebagai gambar dan Bab IV disembunyikan dari pembaca.
                </p>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full bg-red-600 transition-all"
                  style={{ width: `${loadingProgress}%` }}
                />
              </div>
              <p className="text-xs font-semibold text-slate-500">
                {loadingProgress ? `${loadingProgress}%` : "Menyiapkan viewer..."}
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="flex h-full items-center justify-center px-6 text-center text-sm leading-6 text-rose-700">
            {error}
          </div>
        ) : document ? (
          <div
            ref={containerRef}
            aria-label={title}
            className="relative pdf-reader-scroll h-full overflow-auto bg-slate-200 px-4 select-none"
            style={{
              overflowAnchor: 'none',
              paddingTop: `calc(1.5rem * ${zoom})`,
              paddingBottom: `calc(1.5rem * ${zoom})`,
            } as React.CSSProperties}
            role="document"
            tabIndex={0}
            onKeyDown={(event) => {
              if (!event.ctrlKey && !event.metaKey) return;

              const key = event.key.toLowerCase();
              if (key === "+" || key === "=") {
                event.preventDefault();
                zoomIn();
              } else if (key === "-" || key === "_") {
                event.preventDefault();
                zoomOut();
              } else if (key === "0") {
                event.preventDefault();
                resetZoom();
              }
            }}
          >
            {hiddenPageNumbers.size ? (
              <p className="mx-auto mb-4 w-fit rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-500 shadow-sm">
                Bab IV disembunyikan dari viewer
              </p>
            ) : null}
            <div 
              className="mx-auto flex w-max min-w-full flex-col items-center"
              style={{ gap: `calc(1.5rem * ${zoom})` }}
            >
              {visiblePageNumbers.map((pageNumber) => (
                <PdfCanvasPage
                  key={`${pdfUrl}-${pageNumber}`}
                  document={document}
                  pageNumber={pageNumber}
                  pageBaseWidth={pageBaseWidth}
                  rotation={rotation}
                  zoom={zoom}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function clampZoom(value: number) {
  return Math.max(MIN_PDF_ZOOM, Math.min(MAX_PDF_ZOOM, Number(value.toFixed(2))));
}

function getScrollRatio(value: number, maxValue: number) {
  if (maxValue <= 0) return 0;
  return Math.max(0, Math.min(1, value / maxValue));
}

async function detectChapterFourPages(document: PDFDocumentProxy) {
  const hiddenPageNumbers = new Set<number>();
  let chapterFourStart = 0;
  let chapterFiveStart = 0;

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
    const page = await document.getPage(pageNumber);

    try {
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .toUpperCase();

      if (!chapterFourStart && /^(\d+\s+)?BAB\s*(IV|4)\b/.test(pageText)) {
        chapterFourStart = pageNumber;
      } else if (chapterFourStart && /^(\d+\s+)?BAB\s*(V|5)\b/.test(pageText)) {
        chapterFiveStart = pageNumber;
        break;
      }
    } finally {
      page.cleanup();
    }
  }

  if (!chapterFourStart) return hiddenPageNumbers;

  const endPage = chapterFiveStart ? chapterFiveStart - 1 : document.numPages;
  for (let pageNumber = chapterFourStart; pageNumber <= endPage; pageNumber++) {
    hiddenPageNumbers.add(pageNumber);
  }

  return hiddenPageNumbers;
}

function queuePdfPageRender(run: () => Promise<void>) {
  const queuedRender: QueuedPageRender = {
    cancelled: false,
    run,
  };

  pageRenderQueue.push(queuedRender);
  flushPdfPageRenderQueue();

  return () => {
    queuedRender.cancelled = true;
    const queuedIndex = pageRenderQueue.indexOf(queuedRender);
    if (queuedIndex >= 0) {
      pageRenderQueue.splice(queuedIndex, 1);
    }
  };
}

function flushPdfPageRenderQueue() {
  while (activePageRenders < MAX_CONCURRENT_PAGE_RENDERS && pageRenderQueue.length > 0) {
    const nextRender = pageRenderQueue.shift();
    if (!nextRender || nextRender.cancelled) continue;

    activePageRenders += 1;
    void nextRender.run().finally(() => {
      activePageRenders = Math.max(0, activePageRenders - 1);
      flushPdfPageRenderQueue();
    });
  }
}

function getCanvasOutputScale(viewportWidth: number, viewportHeight: number) {
  const devicePixelRatio = window.devicePixelRatio || 1;
  const maxAreaScale = Math.sqrt(MAX_CANVAS_PIXELS / Math.max(1, viewportWidth * viewportHeight));

  return Math.max(0.75, Math.min(devicePixelRatio, MAX_CANVAS_PIXEL_RATIO, maxAreaScale));
}

interface PdfCanvasPageProps {
  document: PDFDocumentProxy;
  pageNumber: number;
  pageBaseWidth: number;
  rotation: number;
  zoom: number;
}

const PdfCanvasPage = memo(function PdfCanvasPage({
  document,
  pageNumber,
  pageBaseWidth,
  rotation,
  zoom,
}: PdfCanvasPageProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNumber === 1);
  const [isRendered, setIsRendered] = useState(false);
  const [aspectRatio, setAspectRatio] = useState(1.414);
  const [renderPageWidth, setRenderPageWidth] = useState(pageBaseWidth);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let timeout: NodeJS.Timeout;
    const observer = new ResizeObserver(([entry]) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        setRenderPageWidth(entry.contentRect.width);
      }, 250);
    });

    observer.observe(wrapper);
    return () => {
      observer.disconnect();
      clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (isVisible) return;

    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const visibilityObserver = new IntersectionObserver(
      ([entry], observer) => {
        if (!entry?.isIntersecting) return;

        setIsVisible(true);
        observer.disconnect();
      },
      { rootMargin: "400px 0px" },
    );

    visibilityObserver.observe(wrapper);
    return () => visibilityObserver.disconnect();
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;

    let isCancelled = false;
    let renderTask: RenderTask | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const targetCanvas = canvas;

    async function renderPage() {
      let page: PDFPageProxy | null = null;

      try {
        setIsRendered(false);
        page = await document.getPage(pageNumber);
        if (isCancelled) return;

        const initialViewport = page.getViewport({ scale: 1, rotation });
        
        if (!isCancelled) {
          setAspectRatio(initialViewport.height / initialViewport.width);
        }

        const scale = renderPageWidth / initialViewport.width;
        const viewport = page.getViewport({ scale, rotation });
        const context = targetCanvas.getContext("2d", { alpha: false });
        if (!context) return;

        const outputScale = getCanvasOutputScale(viewport.width, viewport.height);
        targetCanvas.width = Math.floor(viewport.width * outputScale);
        targetCanvas.height = Math.floor(viewport.height * outputScale);

        context.setTransform(outputScale, 0, 0, outputScale, 0, 0);

        renderTask = page.render({
          canvas: targetCanvas,
          canvasContext: context,
          viewport,
        });

        await renderTask.promise;

        if (!isCancelled) {
          setIsRendered(true);
        }
      } catch (caughtError) {
        if (!isCancelled && !(caughtError instanceof Error && caughtError.name === "RenderingCancelledException")) {
          console.error("[thesis-pdf-viewer] Failed to render PDF page", caughtError);
        }
      } finally {
        page?.cleanup();
      }
    }

    const cancelQueuedRender = queuePdfPageRender(renderPage);

    return () => {
      isCancelled = true;
      cancelQueuedRender();
      renderTask?.cancel();
    };
  }, [document, isVisible, pageNumber, renderPageWidth, rotation]);

  return (
    <div
      id={`pdf-page-${pageNumber}`}
      data-page-number={pageNumber}
      ref={wrapperRef}
      className="relative flex justify-center pdf-page"
      style={{
        width: `calc(max(320px, min(${MAX_RENDERED_PAGE_WIDTH}px, ${pageBaseWidth}px * ${zoom})))`,
        minHeight: `calc(max(320px, min(${MAX_RENDERED_PAGE_WIDTH}px, ${pageBaseWidth}px * ${zoom})) * ${aspectRatio})`,
      }}
    >
      {!isRendered ? (
        <div className="absolute top-6 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-500 shadow-sm">
          Memuat halaman {pageNumber}
        </div>
      ) : null}
      <canvas
        ref={canvasRef}
        aria-label={`Halaman ${pageNumber}`}
        className="select-none rounded-sm bg-white shadow-lg ring-1 ring-slate-300 w-full h-auto"
      />
    </div>
  );
});
