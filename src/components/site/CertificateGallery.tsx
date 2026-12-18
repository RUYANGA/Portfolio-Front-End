"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Certification } from "@/lib/api/types";
import { ArrowLeft, ArrowRight, ArrowUpRight, Award, Eye, Shield, XIcon } from "@/components/ui/Icons";
import ApiImage from "@/components/ui/ApiImage";

/**
 * Picks the picture to show for a certificate: the API's image first, then the bundled copy once
 * the API's file fails to load, then nothing (the card shows a placeholder).
 */
function useCertificateImages(items: Certification[]) {
  const [failed, setFailed] = useState<Record<string, number>>({});
  const sources = items.map((c) => [c.image, c.fallback_image].filter((s, i, all): s is string => !!s && all.indexOf(s) === i));
  const srcFor = (i: number) => sources[i][failed[items[i].name] ?? 0] ?? null;
  const onError = (i: number) => setFailed((f) => ({ ...f, [items[i].name]: (f[items[i].name] ?? 0) + 1 }));
  return { srcFor, onError };
}

/** Certificate cards with thumbnails; clicking one opens the full certificate in a dialog. */
export default function CertificateGallery({ items }: { items: Certification[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const { srcFor, onError } = useCertificateImages(items);
  const viewable = items.map((_, i) => i).filter((i) => srcFor(i));

  const open = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  const step = useCallback(
    (dir: 1 | -1) => {
      if (index === null || viewable.length < 2) return;
      const pos = viewable.indexOf(index);
      setIndex(viewable[(pos + dir + viewable.length) % viewable.length]);
    },
    [index, viewable],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const onClose = () => setIndex(null);
    dialog.addEventListener("keydown", onKey);
    dialog.addEventListener("close", onClose);
    return () => {
      dialog.removeEventListener("keydown", onKey);
      dialog.removeEventListener("close", onClose);
    };
  }, [step]);

  const current = index === null ? null : items[index];
  const currentSrc = index === null ? null : srcFor(index);

  return (
    <>
      <ul className="cert-grid">
        {items.map((c, i) => {
          const src = srcFor(i);
          return (
            <li key={c.name} className="card cert-card" data-reveal style={{ "--d": `${(i % 4) * 70}ms` } as React.CSSProperties}>
              {src ? (
                <button type="button" className="cert-thumb" onClick={() => open(i)} aria-label={`View ${c.name} certificate`}>
                  <ApiImage
                    src={src}
                    alt={`${c.name} certificate issued by ${c.issuer}`}
                    width={480}
                    height={360}
                    sizes="(min-width: 1024px) 280px, (min-width: 640px) 45vw, 90vw"
                    onError={() => onError(i)}
                  />
                  <span className="cert-zoom" aria-hidden="true">
                    <Eye size={14} />
                    View certificate
                  </span>
                </button>
              ) : (
                <span className="cert-thumb cert-thumb-empty" aria-hidden="true">
                  <Award size={28} />
                </span>
              )}
              <div className="cert-body">
                {c.issuer && <p className="cert-issuer">{c.issuer}</p>}
                <h4>{c.name}</h4>
                <div className="cert-foot">
                  {c.year && <span className="cert-year">Issued {c.year}</span>}
                  {c.credential_url ? (
                    <a className="cert-verify" href={c.credential_url} target="_blank" rel="noopener noreferrer">
                      <Shield size={14} />
                      Verify
                      <span className="visually-hidden"> {c.name} credential (opens in a new tab)</span>
                    </a>
                  ) : (
                    src && (
                      <button type="button" className="cert-verify" onClick={() => open(i)}>
                        <Eye size={14} />
                        View
                        <span className="visually-hidden"> {c.name} certificate</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <dialog
        ref={dialogRef}
        className="cert-dialog"
        aria-label={current ? `${current.name} certificate` : "Certificate"}
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        {current && currentSrc && index !== null && (
          <figure>
            <header className="cert-dialog-head">
              <span>
                <strong>{current.name}</strong>
                <span className="cert-dialog-sub">{[current.issuer, current.year && `Issued ${current.year}`].filter(Boolean).join(" · ")}</span>
              </span>
              <button type="button" className="icon-button" onClick={close} aria-label="Close" autoFocus>
                <XIcon size={16} />
              </button>
            </header>
            <div className="cert-dialog-stage">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={currentSrc} alt={`${current.name} certificate`} onError={() => onError(index)} />
            </div>
            <figcaption>
              {viewable.length > 1 ? (
                <span className="cert-dialog-nav">
                  <button type="button" className="icon-button" onClick={() => step(-1)} aria-label="Previous certificate">
                    <ArrowLeft size={16} />
                  </button>
                  <span className="cert-dialog-count" aria-live="polite">
                    {viewable.indexOf(index) + 1} of {viewable.length}
                  </span>
                  <button type="button" className="icon-button" onClick={() => step(1)} aria-label="Next certificate">
                    <ArrowRight size={16} />
                  </button>
                </span>
              ) : (
                <span />
              )}
              <span className="cert-dialog-actions">
                <a className="button button-secondary button-sm" href={currentSrc} target="_blank" rel="noopener noreferrer">
                  Full size
                  <ArrowUpRight size={14} />
                </a>
                {current.credential_url && (
                  <a className="button button-primary button-sm" href={current.credential_url} target="_blank" rel="noopener noreferrer">
                    <Shield size={14} />
                    Verify credential
                  </a>
                )}
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </>
  );
}
