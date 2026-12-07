"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { MessageCircle, X } from "lucide-react";
import type { ReaderManifest } from "@/lib/reader/types";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
const ChatPanel = dynamic(
  () => import("./chat-panel").then((m) => m.ChatPanel),
  {
    loading: () => (
      <p className="p-6 text-sm text-slate-600" role="status">
        Menyiapkan asisten…
      </p>
    ),
    ssr: false,
  },
);
export function ChatLauncher({
  thesisId,
  scope,
  portalContainer,
}: {
  thesisId?: string;
  scope?: { kind: "book" | "thesis"; id: string };
  portalContainer?: HTMLElement;
} = {}) {
  const scopedThesisId =
    thesisId || (scope?.kind === "thesis" ? scope.id : undefined);
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return (
    <Dialog open={open} onOpenChange={setOpen} modal={false}>
      <DialogTrigger asChild>
        <button
          className="catalog-chat-launcher"
          type="button"
          aria-label={
            scopedThesisId
              ? "Buka chatbot Tama untuk skripsi ini"
              : "Buka chatbot Tama"
          }
          hidden={open}
          data-paused={hidden || open ? "true" : undefined}
        >
          <span className="tama-launcher-figure" aria-hidden="true">
            <Image
              src="/mascots/tama-chat.png"
              alt=""
              width={112}
              height={103}
              sizes="112px"
              className="tama-launcher-image"
            />
          </span>
          <span className="tama-launcher-label">
            <MessageCircle size={14} aria-hidden="true" />
            {scopedThesisId ? "Tanya Skripsi Ini" : "Tanya Tama"}
          </span>
        </button>
      </DialogTrigger>
      <DialogContent
        className="catalog-chat-dialog left-auto top-auto translate-x-0 translate-y-0"
        hideCloseButton
        portalContainer={portalContainer}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          close.current?.focus({ preventScroll: true });
        }}
      >
        <div className="tama-chat-header">
          <Image
            src="/mascots/tama-chat.png"
            alt=""
            width={56}
            height={51}
            sizes="56px"
            className="tama-chat-avatar"
          />
          <div>
            <DialogTitle>Tama</DialogTitle>
            <p>
              {scopedThesisId
                ? "Khusus isi skripsi ini"
                : "Skripsi & Info Web Ruang Baca"}
            </p>
          </div>
          <DialogClose asChild>
            <button
              ref={close}
              type="button"
              className="tama-chat-close"
              aria-label="Tutup percakapan Tama"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </DialogClose>
        </div>
        {open &&
          (scopedThesisId ? (
            <ThesisChat key={scopedThesisId} id={scopedThesisId} />
          ) : (
            <ChatPanel />
          ))}
      </DialogContent>
    </Dialog>
  );
}

function ThesisChat({ id }: { id: string }) {
  const [revision, setRevision] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const response = await fetch(`/api/reader/thesis/${encodeURIComponent(id)}`, { signal });
        if (signal.aborted) return;
        if (response.ok) {
          const manifest: ReaderManifest = await response.json();
          if (signal.aborted) return;
          if (manifest.searchReady && manifest.revision) {
            setRevision(manifest.revision);
          }
        }
      } catch {
        // Fallback ke pembacaan metadata & PDF langsung di server saat indeks belum tersedia.
      } finally {
        if (!signal.aborted) setReady(true);
      }
    }

    void load();
    return () => controller.abort();
  }, [id]);

  if (!ready) {
    return (
      <div className="reader-panel-intro">
        <h2>Tanya skripsi ini</h2>
        <p role="status">Menyiapkan sumber skripsi…</p>
      </div>
    );
  }

  return (
    <ChatPanel
      title="Tanya skripsi ini"
      scope={revision ? { kind: "thesis", id, revision } : { kind: "thesis", id }}
    />
  );
}
