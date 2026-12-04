"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { OPEN_PREFERENCES_EVENT, readConsent, saveConsent } from "@/lib/consent";

type CookieBannerProps = {
  /** Vrai si un outil de mesure ou de publicité est configuré dans les réglages. */
  trackersConfigured: boolean;
};

const button =
  "inline-flex h-11 flex-1 items-center justify-center rounded-[6px] px-5 text-[12px] font-semibold uppercase tracking-[0.1em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text sm:flex-none";

/**
 * Bandeau de consentement (spec 14.5) : « Tout refuser » et « Tout accepter » de même niveau,
 * « Personnaliser ». Il ne s'affiche d'office que si un traceur est configuré : sans outil de
 * mesure ni de publicité, il n'y a rien à consentir (DECISIONS D25) ; « Gérer mes cookies »
 * l'ouvre toujours.
 */
export function CookieBanner({ trackersConfigured }: CookieBannerProps) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [ads, setAds] = useState(false);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Lecture du choix après l'hydratation (le stockage n'existe pas côté serveur).
    const stored = readConsent();
    const timer = window.setTimeout(() => {
      if (stored) {
        setAnalytics(stored.analytics);
        setAds(stored.ads);
      } else if (trackersConfigured) {
        setOpen(true);
      }
    }, 0);
    const onOpen = () => {
      const c = readConsent();
      setAnalytics(c?.analytics ?? false);
      setAds(c?.ads ?? false);
      setCustom(true);
      setOpen(true);
      window.setTimeout(() => panelRef.current?.focus(), 0);
    };
    window.addEventListener(OPEN_PREFERENCES_EVENT, onOpen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(OPEN_PREFERENCES_EVENT, onOpen);
    };
  }, [trackersConfigured]);

  if (!open) return null;

  const decide = (choice: { analytics: boolean; ads: boolean }) => {
    saveConsent(choice);
    setOpen(false);
    setCustom(false);
  };

  return (
    <div
      data-print-hide
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape" && (!trackersConfigured || readConsent())) setOpen(false);
      }}
      className="cookie-banner fixed inset-x-3 bottom-3 z-50 mx-auto max-w-3xl rounded-[8px] border border-border bg-bg-alt p-5 shadow-[0_8px_30px_rgb(0_0_0/0.12)] outline-none sm:p-6"
    >
      <h2 id={titleId} className="mb-2 font-heading text-[15px] uppercase tracking-[0.06em]">
        Vos choix sur les cookies
      </h2>

      {trackersConfigured ? (
        <p className="text-[14px] text-text-muted">
          Nous utilisons des cookies nécessaires au fonctionnement du site (session, panier). Avec
          votre accord, nous mesurons aussi l&apos;audience et l&apos;efficacité de nos annonces.
          Vous pouvez changer d&apos;avis à tout moment via « Gérer mes cookies », en bas de page.{" "}
          <Link href="/legal/cookies" className="underline">
            En savoir plus
          </Link>
        </p>
      ) : (
        <p className="text-[14px] text-text-muted">
          Ce site n&apos;utilise aujourd&apos;hui aucun cookie de mesure d&apos;audience ni de
          publicité : seulement les cookies nécessaires à son fonctionnement (session, panier), qui
          ne demandent pas votre accord.{" "}
          <Link href="/legal/cookies" className="underline">
            En savoir plus
          </Link>
        </p>
      )}

      {trackersConfigured && custom && (
        <fieldset className="mt-4 space-y-3 border-t border-border pt-4">
          <legend className="sr-only">Catégories de cookies</legend>
          <label className="flex items-start gap-3 text-[14px]">
            <input type="checkbox" checked disabled className="mt-1 size-4 accent-text" />
            <span>
              <strong>Nécessaires</strong> : session, panier, sécurité. Toujours actifs.
            </span>
          </label>
          <label className="flex items-start gap-3 text-[14px]">
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="mt-1 size-4 accent-text"
            />
            <span>
              <strong>Mesure d&apos;audience</strong> (Google Analytics) : comprendre quelles pages
              vous intéressent.
            </span>
          </label>
          <label className="flex items-start gap-3 text-[14px]">
            <input
              type="checkbox"
              checked={ads}
              onChange={(e) => setAds(e.target.checked)}
              className="mt-1 size-4 accent-text"
            />
            <span>
              <strong>Publicité</strong> (Google Ads) : mesurer l&apos;efficacité de nos annonces.
            </span>
          </label>
        </fieldset>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {trackersConfigured ? (
          <>
            <button
              type="button"
              onClick={() => decide({ analytics: false, ads: false })}
              className={`${button} bg-btn-bg text-btn-text`}
            >
              Tout refuser
            </button>
            <button
              type="button"
              onClick={() => decide({ analytics: true, ads: true })}
              className={`${button} bg-btn-bg text-btn-text`}
            >
              Tout accepter
            </button>
            {custom ? (
              <button
                type="button"
                onClick={() => decide({ analytics, ads })}
                className={`${button} border border-text`}
              >
                Enregistrer mes choix
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCustom(true)}
                className={`${button} border border-text`}
              >
                Personnaliser
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className={`${button} bg-btn-bg text-btn-text`}
          >
            J&apos;ai compris
          </button>
        )}
      </div>
    </div>
  );
}
