import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AnalyticsEvent } from "@/components/analytics/AnalyticsEvent";
import { FollowArtistButton } from "@/components/artwork/AlertForms";
import { AvailabilityBlock } from "@/components/artwork/AvailabilityBlock";
import { ArtworkGallery } from "@/components/artwork/ArtworkGallery";
import { ArtworkPrice, PurchasePanel, PurchaseProvider } from "@/components/artwork/Purchase";
import { RememberViewed } from "@/components/artwork/RememberViewed";
import { ArtworkCarousel } from "@/components/catalog/ArtworkCarousel";
import { RecentlyViewed } from "@/components/catalog/RecentlyViewed";
import { Accordion, AccordionItem } from "@/components/ui/Accordion";
import { IconLock, IconReturn, IconTruck } from "@/components/ui/icons";
import { publicEnv } from "@/lib/env";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { getArtwork } from "@/lib/catalog/artwork";
import {
  aboutHtml,
  artworkDimensions,
  artworkJsonLd,
  availability,
  characteristics,
  editionLine,
  jsonLdString,
  maxQuantity,
  sameArtist,
  similarArtworks,
  summaryBullets,
  techniqueLine,
  typeDescription,
  whatsappMessage,
  type ArtworkDetail,
} from "@/lib/catalog/artwork-content";
import { toCardData } from "@/lib/catalog/card";
import { getCatalog } from "@/lib/catalog/data";
import { sortRows } from "@/lib/catalog/filters";
import { formatPrice } from "@/lib/money";
import { getPublicSettings } from "@/lib/site/data";
import type { PublicSettings } from "@/lib/site/types";
import { whatsappHref } from "@/lib/site/whatsapp";
import { artworkImageUrl } from "@/lib/storage";

/** Fiches pré-calculées à la construction ; les autres le sont à la première visite (D43). */
export async function generateStaticParams() {
  const catalog = await getCatalog();
  return sortRows(
    catalog.filter((i) => i.status === "available"),
    "pertinence",
  )
    .slice(0, 48)
    .map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/oeuvres/[slug]">): Promise<Metadata> {
  const a = await getArtwork((await params).slug);
  if (!a) return { title: "Page introuvable", robots: { index: false } };
  const dims = artworkDimensions(a);
  const description =
    a.seoDescription ||
    [
      `${a.title} de ${a.artist.name}`,
      typeDescription(a).toLowerCase(),
      techniqueLine(a)?.toLowerCase(),
      dims,
      `${a.variants.length ? "à partir de " : ""}${formatPrice(a.priceCents)}`,
    ]
      .filter(Boolean)
      .join(", ") + ". Certificat d'authenticité, paiement sécurisé, livraison assurée.";
  const image = a.images[0];
  return {
    title: a.seoTitle || `${a.title} – ${a.artist.name}`,
    description,
    alternates: { canonical: `/oeuvres/${a.slug}` },
    openGraph: {
      type: "website",
      siteName: "Art Éclat",
      locale: "fr_FR",
      title: `${a.title} – ${a.artist.name}`,
      description,
      images: image
        ? [
            {
              url: artworkImageUrl(image.path),
              width: image.width,
              height: image.height,
              alt: image.alt,
            },
          ]
        : undefined,
    },
  };
}

type Params = PageProps<"/oeuvres/[slug]">["params"];

/**
 * Fiche œuvre (spec 10). L'adresse n'est lue que dans des zones `<Suspense>` : le cadre de la
 * page est commun à toutes les fiches et la navigation reste instantanée.
 */
export default function ArtworkPage({ params }: PageProps<"/oeuvres/[slug]">) {
  return (
    <div className="flex flex-col">
      <Suspense fallback={<ArtworkSkeleton />}>
        <ArtworkContent params={params} />
      </Suspense>
    </div>
  );
}

async function ArtworkContent({ params }: { params: Params }) {
  const { slug } = await params;
  const [a, settings] = await Promise.all([getArtwork(slug), getPublicSettings()]);
  if (!a) notFound();

  const url = `${publicEnv.siteUrl}/oeuvres/${a.slug}`;
  const state = availability(a);
  const jsonLd = artworkJsonLd(a, {
    url,
    imageUrl: artworkImageUrl,
    shippingCents: settings.shop.shipping_cents,
    withdrawalDays: settings.shop.withdrawal_days,
  });
  const whatsapp = whatsappHref(settings.contact, whatsappMessage(a, url));
  const shipping = formatPrice(settings.shop.shipping_cents);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdString(
            breadcrumbJsonLd(publicEnv.siteUrl, [
              { name: "Accueil", href: "/" },
              { name: "Œuvres", href: "/collections/toutes-les-oeuvres" },
              ...(a.catalogue
                ? [{ name: a.catalogue.name, href: `/collections/${a.catalogue.slug}` }]
                : []),
              { name: a.title },
            ]),
          ),
        }}
      />
      <RememberViewed slug={a.slug} />
      <AnalyticsEvent
        name="view_item"
        params={{
          currency: "EUR",
          value: a.priceCents / 100,
          items: [
            {
              item_id: a.slug,
              item_name: a.title,
              item_brand: a.artist.name,
              item_category: a.typeLabel ?? undefined,
              price: a.priceCents / 100,
            },
          ],
        }}
      />

      <div className="mx-auto w-full max-w-[1600px] px-4 pb-16 pt-6 sm:px-8 xl:px-12">
        <Breadcrumb artwork={a} />

        <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12 xl:gap-20">
          <ArtworkGallery
            slug={a.slug}
            title={a.title}
            images={a.images.map((i) => ({
              src: artworkImageUrl(i.path),
              width: i.width,
              height: i.height,
              alt: i.alt,
            }))}
          />

          <div className="artwork-info lg:self-start">
            <PurchaseProvider
              variants={a.variants.map((v) => ({
                id: v.id,
                label: v.label,
                priceCents: v.priceCents,
              }))}
              priceCents={a.priceCents}
              compareAtCents={a.compareAtCents}
            >
              <div className="flex flex-wrap items-center gap-3">
                {a.artist.href ? (
                  <Link
                    href={a.artist.href}
                    className="text-[13px] uppercase tracking-[0.06em] text-text-muted hover:text-text hover:underline"
                  >
                    {a.artist.name}
                  </Link>
                ) : (
                  <span className="text-[13px] uppercase tracking-[0.06em] text-text-muted">
                    {a.artist.name}
                  </span>
                )}
                <FollowArtistButton
                  slug={a.slug}
                  artistSlug={a.artist.slug}
                  artistName={a.artist.name}
                />
              </div>
              <h1 className="mt-3 font-heading text-[20px] uppercase leading-tight tracking-[0.06em] md:text-[24px]">
                {a.title}
              </h1>
              <ArtworkPrice note={`TVA incluse — Livraison assurée : ${shipping}`} />

              <hr className="my-6 border-border" />

              <Summary artwork={a} />
              <AvailabilityBlock
                artwork={a}
                state={state}
                shippingDelay={settings.shop.shipping_delay_label}
              />

              <p className="mt-6">
                <a href="#informations" className="text-[14px] font-bold hover:underline">
                  Plus d&apos;informations sur cette œuvre
                </a>
              </p>

              <div id="informations" className="mt-4 scroll-mt-32">
                <ArtworkAccordions artwork={a} settings={settings} />
              </div>

              <PurchasePanel
                slug={a.slug}
                title={a.title}
                maxQty={maxQuantity(a)}
                status={state.state === "available" ? "available" : state.state}
                whatsappHref={whatsapp}
              />

              <Reassurance
                days={settings.shop.reservation_days}
                withdrawalDays={settings.shop.withdrawal_days}
                shipping={shipping}
              />
            </PurchaseProvider>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        <Recommendations artwork={a} />
      </Suspense>
      <RecentlyViewed exclude={a.slug} title="Les œuvres consultées" />
    </>
  );
}

function Breadcrumb({ artwork: a }: { artwork: ArtworkDetail }) {
  const link = "hover:text-text hover:underline";
  return (
    <nav aria-label="Fil d'Ariane">
      <ol className="flex flex-wrap gap-x-2 text-[11px] uppercase tracking-[0.08em] text-text-muted">
        <li>
          <Link href="/" className={link}>
            Accueil
          </Link>
        </li>
        <li aria-hidden="true">/</li>
        <li>
          <Link href="/collections/toutes-les-oeuvres" className={link}>
            Œuvres
          </Link>
        </li>
        {a.catalogue && (
          <>
            <li aria-hidden="true">/</li>
            <li>
              <Link href={`/collections/${a.catalogue.slug}`} className={link}>
                {a.catalogue.name}
              </Link>
            </li>
          </>
        )}
        <li aria-hidden="true">/</li>
        <li aria-current="page">{a.title}</li>
      </ol>
    </nav>
  );
}

/** Résumé structuré (10.1, point 5). */
function Summary({ artwork: a }: { artwork: ArtworkDetail }) {
  const technique = techniqueLine(a);
  return (
    <div className="text-[15px]">
      <p className="font-bold">{editionLine(a)}</p>
      {technique && <p>{technique}</p>}
      <ul className="mt-4 space-y-0.5">
        {summaryBullets(a).map((b) => (
          <li key={b}>• {b}</li>
        ))}
      </ul>
    </div>
  );
}

function Html({ html }: { html: string }) {
  return <div className="rich-text" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Accordéons (10.1, point 8), générés à partir des données (D42). */
function ArtworkAccordions({
  artwork: a,
  settings,
}: {
  artwork: ArtworkDetail;
  settings: PublicSettings;
}) {
  const about = aboutHtml(a);
  const certificate = a.certificateNumber || a.reference;
  const shop = settings.shop;
  const items: { title: string; body: ReactNode }[] = [];

  if (about) items.push({ title: "À propos de l'œuvre", body: <Html html={about} /> });

  items.push({
    title: "Caractéristiques & style",
    body: (
      <>
        <ul className="list-disc space-y-1 pl-5">
          {characteristics(a).map((row) => (
            <li key={row.label}>
              <strong className="text-text">{row.label}</strong> : {row.value}
            </li>
          ))}
        </ul>
        {a.discover.length > 0 && (
          <p className="mt-4">
            À découvrir aussi :{" "}
            {a.discover.map((d, i) => (
              <span key={d.href}>
                {i > 0 && " · "}
                <Link href={d.href} className="underline underline-offset-4 hover:text-text">
                  {d.label}
                </Link>
              </span>
            ))}
          </p>
        )}
      </>
    ),
  });

  items.push({
    title: "Authenticité & certificat",
    body: (
      <div className="space-y-3">
        <p>
          {a.kind === "unique"
            ? "Œuvre originale, pièce unique."
            : `${editionLine({ ...a, signature: null })}.`}{" "}
          Œuvre confiée par l&apos;artiste, vendue et expédiée par Art Éclat.
        </p>
        <p>
          Elle est accompagnée d&apos;un certificat d&apos;authenticité délivré par Art Éclat, qui
          nomme l&apos;artiste et reprend la référence de l&apos;œuvre.
        </p>
        {certificate && (
          <p>
            Numéro d&apos;authenticité : <strong className="text-text">{certificate}</strong>
          </p>
        )}
        <p>Après le paiement, le certificat est disponible dans votre espace client.</p>
      </div>
    ),
  });

  if (a.artist.bioHtml) {
    items.push({ title: `À propos de ${a.artist.name}`, body: <Html html={a.artist.bioHtml} /> });
  }

  items.push({
    title: "Livraison, paiement & rétractation",
    body: (
      <div className="space-y-3">
        <p>
          Emballage sur mesure, adapté à chaque œuvre, et transport assuré jusqu&apos;à la
          livraison. Forfait de livraison : {formatPrice(shop.shipping_cents)} par commande.
          Expédition sous {shop.shipping_delay_label} après réception du paiement.
        </p>
        <p>
          Paiement sécurisé : l&apos;œuvre est réservée à votre nom pendant {shop.reservation_days}{" "}
          jours après la commande.{" "}
          <Link
            href="/pages/paiement-securise"
            className="underline underline-offset-4 hover:text-text"
          >
            Tout savoir sur le paiement
          </Link>
        </p>
        <p>
          Vous disposez de {shop.withdrawal_days} jours après la réception pour changer d&apos;avis
          (droit de rétractation).{" "}
          <Link href="/legal/cgv" className="underline underline-offset-4 hover:text-text">
            Conditions générales de vente
          </Link>
        </p>
      </div>
    ),
  });

  return (
    <Accordion>
      {items.map((item) => (
        <AccordionItem key={item.title} title={item.title}>
          {item.body}
        </AccordionItem>
      ))}
    </Accordion>
  );
}

/** Mini-réassurance (10.1, point 13 ; libellés selon D34). */
function Reassurance({
  days,
  withdrawalDays,
  shipping,
}: {
  days: number;
  withdrawalDays: number;
  shipping: string;
}) {
  const row = "flex items-center gap-3";
  return (
    <ul className="mt-8 space-y-3 border-t border-border pt-6 text-[14px]">
      <li className={row}>
        <IconLock size={20} />
        <span>
          <Link href="/pages/paiement-securise" className="hover:underline">
            Paiement sécurisé
          </Link>{" "}
          — œuvre réservée à votre nom {days} jours après la commande
        </span>
      </li>
      <li className={row}>
        <IconTruck size={20} />
        <span>Livraison assurée : {shipping}, emballage sur mesure</span>
      </li>
      <li className={row}>
        <IconReturn size={20} />
        <span>{withdrawalDays} jours pour changer d&apos;avis</span>
      </li>
    </ul>
  );
}

/** « Du même artiste » et « Vous aimerez aussi » (10.2). */
async function Recommendations({ artwork: a }: { artwork: ArtworkDetail }) {
  const catalog = await getCatalog();
  const current = catalog.find((i) => i.slug === a.slug);
  if (!current) return null;
  const same = sameArtist(current, catalog).slice(0, 12);
  const similar = similarArtworks(current, catalog, 12);

  return (
    <>
      {same.length >= 2 && (
        <Section id="meme-artiste" title="Du même artiste">
          <ArtworkCarousel
            label={`Autres œuvres de ${a.artist.name}`}
            cards={same.map(toCardData)}
          />
          {a.artist.href && (
            <p className="mt-8 text-center">
              <Link
                href={a.artist.href}
                className="text-[13px] font-semibold uppercase tracking-[0.1em] underline underline-offset-4"
              >
                Toutes les œuvres de {a.artist.name}
              </Link>
            </p>
          )}
        </Section>
      )}
      {similar.length >= 2 && (
        <Section id="vous-aimerez-aussi" title="Vous aimerez aussi">
          <ArtworkCarousel label="Œuvres proches" cards={similar.map(toCardData)} />
        </Section>
      )}
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      aria-labelledby={id}
      className="mx-auto w-full max-w-[1600px] border-t border-border px-4 py-16 sm:px-8 xl:px-12"
    >
      <h2
        id={id}
        className="mb-10 text-center font-heading text-[20px] uppercase tracking-[0.06em] md:text-[26px]"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

function ArtworkSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto w-full max-w-[1600px] px-4 pb-16 pt-6 sm:px-8 xl:px-12"
    >
      <div className="skeleton h-3 w-72 max-w-full" />
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12 xl:gap-20">
        <div className="artwork-stage skeleton" />
        <div className="space-y-4">
          <div className="skeleton h-4 w-32" />
          <div className="skeleton h-7 w-2/3" />
          <div className="skeleton h-5 w-24" />
          <div className="skeleton mt-8 h-32 w-full" />
          <div className="skeleton h-12 w-full" />
        </div>
      </div>
    </div>
  );
}
