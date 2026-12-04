"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { IconSearch } from "@/components/ui/icons";
import { formatPrice } from "@/lib/money";
import { searchCatalog, type SearchResults } from "@/lib/search";
import { artworkImageUrl } from "@/lib/storage";

const MIN_CHARS = 2;
const DEBOUNCE_MS = 250;

/**
 * Recherche (spec 7.5) : tiroir depuis le haut, résultats instantanés dès 2 caractères
 * (anti-rebond 250 ms) : 6 œuvres, les artistes correspondants et « Voir tous les résultats ».
 */
export function SearchPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useRef(0);
  const router = useRouter();
  const statusId = useId();

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < MIN_CHARS) return;
    const id = ++latest.current;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const r = await searchCatalog(q, 6);
        if (id === latest.current) setResults(r);
      } catch {
        if (id === latest.current) setResults({ artworks: [], artists: [], error: true });
      } finally {
        if (id === latest.current) setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  const q = query.trim();
  const shown = q.length >= MIN_CHARS ? results : null;
  const allHref = `/recherche?q=${encodeURIComponent(q)}`;
  const empty = shown && !shown.error && shown.artworks.length === 0 && shown.artists.length === 0;

  return (
    <Drawer open={open} onClose={onClose} side="top" label="Rechercher">
      <div className="mx-auto max-w-5xl px-4 pb-8 pt-6 sm:px-8">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.length < MIN_CHARS) return;
            onClose();
            router.push(allHref);
          }}
          className="mr-12 flex items-center gap-3 border-b border-text pb-2"
        >
          <IconSearch />
          <label htmlFor={`${statusId}-input`} className="sr-only">
            Rechercher une œuvre, un artiste, une technique
          </label>
          <input
            ref={inputRef}
            id={`${statusId}-input`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Dans un champ « search », Échap ne ferait que vider le texte : on ferme le tiroir.
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder="Une œuvre, un artiste, une technique…"
            autoComplete="off"
            enterKeyHint="search"
            aria-describedby={statusId}
            className="h-12 w-full bg-transparent text-lg outline-none placeholder:text-text-muted"
          />
        </form>

        <p id={statusId} aria-live="polite" className="mt-3 min-h-5 text-[13px] text-text-muted">
          {q.length > 0 && q.length < MIN_CHARS && "Tapez au moins 2 caractères."}
          {q.length >= MIN_CHARS && loading && "Recherche…"}
          {!loading && empty && `Aucun résultat pour « ${q} ».`}
          {!loading && shown?.error && "La recherche est momentanément indisponible."}
          {!loading &&
            shown &&
            shown.artworks.length > 0 &&
            `${shown.artworks.length === 6 ? "Premiers résultats" : `${shown.artworks.length} résultat${shown.artworks.length > 1 ? "s" : ""}`} pour « ${q} ».`}
        </p>

        {shown && (shown.artworks.length > 0 || shown.artists.length > 0) && (
          <div className="mt-4 grid gap-8 md:grid-cols-[1fr_220px]">
            <ul className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
              {shown.artworks.map((a) => (
                <li key={a.slug}>
                  <Link href={`/oeuvres/${a.slug}`} onClick={onClose} className="group flex gap-3">
                    <div className="relative size-16 shrink-0 bg-bg">
                      {a.image_path && (
                        <Image
                          src={artworkImageUrl(a.image_path)}
                          alt=""
                          fill
                          sizes="64px"
                          className="object-contain"
                        />
                      )}
                    </div>
                    <div className="min-w-0 text-[13px] leading-snug">
                      <p className="truncate font-bold uppercase">{a.artist_name}</p>
                      <p className="truncate text-text-muted group-hover:underline">{a.title}</p>
                      <p>
                        {a.status === "sold" ? "Vendu" : formatPrice(a.price_cents)}
                        {a.status === "reserved" && " · Réservée"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            {shown.artists.length > 0 && (
              <div>
                <p className="mb-2 text-[12px] font-bold uppercase tracking-[0.1em]">Artistes</p>
                <ul className="space-y-1.5 text-[14px]">
                  {shown.artists.map((ar) => (
                    <li key={ar.slug}>
                      <Link
                        href={`/artistes/${ar.slug}`}
                        onClick={onClose}
                        className="hover:underline"
                      >
                        {ar.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {shown && shown.artworks.length > 0 && (
          <Link
            href={allHref}
            onClick={onClose}
            className="mt-6 inline-block text-[12px] font-semibold uppercase tracking-[0.1em] underline underline-offset-4"
          >
            Voir tous les résultats
          </Link>
        )}
      </div>
    </Drawer>
  );
}
