import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArtworkCarousel } from "@/components/catalog/ArtworkCarousel";
import { ProductCard, type ProductCardData } from "@/components/catalog/ProductCard";
import { Reveal } from "@/components/motion/Reveal";
import { Accordion, AccordionItem } from "@/components/ui/Accordion";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { IconLock, IconSearch, IconTruck } from "@/components/ui/icons";
import type { QA, Review, Step, Visual } from "@/lib/home/sections";

/* ------------------------------------------------------------------------------------------
   Briques communes
   ------------------------------------------------------------------------------------------ */

type Tone = "default" | "white" | "dark";
const tones: Record<Tone, string> = {
  default: "bg-bg text-text",
  white: "bg-bg-alt text-text",
  dark: "bg-bg-dark text-white",
};

/** Section d'accueil : fond, marges (5.3 : 96 px bureau, 56 px mobile), apparition (6.2). */
export function HomeSection({
  id,
  tone = "default",
  label,
  children,
  className = "",
}: {
  id: string;
  tone?: Tone;
  /** id du titre qui nomme la section. */
  label?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={`section-${id}`}
      aria-labelledby={label}
      className={`${tones[tone]} ${tone === "dark" ? "" : "border-t border-border/70"} py-14 md:py-24 ${className}`}
    >
      <div className="mx-auto w-full max-w-[1600px] px-4 sm:px-8 xl:px-12">{children}</div>
    </section>
  );
}

/** Sur-titre « – … – », titre H2 en capitales et sous-titre (5.2). */
export function SectionHeading({
  id,
  eyebrow,
  title,
  subtitle,
  subtitleHref,
  dark = false,
}: {
  id: string;
  eyebrow?: string | null;
  title: string;
  subtitle?: string | null;
  subtitleHref?: string | null;
  dark?: boolean;
}) {
  return (
    <Reveal as="header" className="mb-10 text-center md:mb-14">
      {eyebrow && (
        <p
          className={`mb-4 text-[12px] uppercase tracking-[0.12em] md:text-[13px] ${dark ? "text-white/85" : "text-text"}`}
        >
          {eyebrow}
        </p>
      )}
      <h2
        id={id}
        className="font-heading text-[20px] uppercase leading-snug tracking-[0.06em] md:text-[28px]"
      >
        {title}
      </h2>
      {subtitle &&
        (subtitleHref ? (
          <Link
            href={subtitleHref}
            className="mt-4 inline-block text-[15px] underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            {subtitle}
          </Link>
        ) : (
          <p className="mt-4 text-[15px]">{subtitle}</p>
        ))}
    </Reveal>
  );
}

function Cta({
  label,
  href,
  variant = "primary",
}: {
  label: string | null;
  href: string | null;
  variant?: "primary" | "light";
}) {
  if (!label || !href) return null;
  return (
    <p className="mt-12 text-center">
      <ButtonLink href={href} variant={variant}>
        {label}
      </ButtonLink>
    </p>
  );
}

/* ------------------------------------------------------------------------------------------
   Visuels avec étiquette (8.4, 8.6, 8.8, 8.10, 8.11)
   ------------------------------------------------------------------------------------------ */

export type TileLayout = {
  /** Colonnes à partir de la tablette. */
  cols: number;
  /** Rapport largeur / hauteur du visuel (« 8 / 7 »). */
  aspect: string;
  /** Largeur d'un visuel sur mobile (défilement horizontal) ; `stack` = une colonne. */
  mobile: string | "stack";
  sizes: string;
};

export function VisualTiles({
  items,
  layout,
}: {
  items: (Visual & { src: string })[];
  layout: TileLayout;
}) {
  const style = {
    "--tile-cols": layout.cols,
    "--tile-mobile": layout.mobile === "stack" ? undefined : layout.mobile,
  } as CSSProperties;
  return (
    <ul className="tile-track" style={style} data-stack={layout.mobile === "stack"}>
      {items.map((item, i) => (
        <li key={item.href + i}>
          <Reveal index={i}>
            <Link
              href={item.href}
              className="group relative block overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
              style={{ aspectRatio: layout.aspect }}
            >
              <Image
                src={item.src}
                alt=""
                fill
                sizes={layout.sizes}
                className="object-cover transition-transform duration-600 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
              />
              <span className="absolute inset-x-3 bottom-[12%] flex justify-center">
                <span className="max-w-full rounded-[8px] bg-bg-alt px-5 py-3 text-center text-[12px] font-semibold uppercase leading-snug tracking-[0.12em] text-text shadow-[0_2px_10px_rgb(0_0_0/0.08)] md:px-6 md:text-[13px]">
                  {item.title}
                </span>
              </span>
            </Link>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

export function VisualSection({
  id,
  tone,
  eyebrow,
  title,
  subtitle,
  subtitleHref,
  items,
  layout,
  ctaLabel,
  href,
}: {
  id: string;
  tone: Tone;
  eyebrow: string | null;
  title: string;
  subtitle?: string | null;
  subtitleHref?: string | null;
  items: (Visual & { src: string })[];
  layout: TileLayout;
  ctaLabel?: string | null;
  href?: string | null;
}) {
  const headingId = `titre-${id}`;
  return (
    <HomeSection id={id} tone={tone} label={headingId}>
      <SectionHeading
        id={headingId}
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        subtitleHref={subtitleHref}
        dark={tone === "dark"}
      />
      <VisualTiles items={items} layout={layout} />
      <Cta
        label={ctaLabel ?? null}
        href={href ?? null}
        variant={tone === "dark" ? "light" : "primary"}
      />
    </HomeSection>
  );
}

/* ------------------------------------------------------------------------------------------
   Œuvres (8.5, 8.7, 8.9)
   ------------------------------------------------------------------------------------------ */

export function ArtworksSection({
  id,
  eyebrow,
  title,
  cards,
  layout,
  ctaLabel,
  href,
}: {
  id: string;
  eyebrow: string | null;
  title: string;
  cards: ProductCardData[];
  layout: "carousel" | "grid";
  ctaLabel: string | null;
  href: string | null;
}) {
  if (!cards.length) return null;
  const headingId = `titre-${id}`;
  return (
    <HomeSection id={id} label={headingId}>
      <SectionHeading id={headingId} eyebrow={eyebrow} title={title} />
      {layout === "carousel" ? (
        <Reveal>
          <ArtworkCarousel label={title} cards={cards} />
        </Reveal>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-8">
          {cards.map((card, i) => (
            <li key={card.slug}>
              <Reveal index={i}>
                <ProductCard data={card} sizes="(min-width: 768px) 25vw, 50vw" />
              </Reveal>
            </li>
          ))}
        </ul>
      )}
      <Cta label={ctaLabel} href={href} />
    </HomeSection>
  );
}

/* ------------------------------------------------------------------------------------------
   Qui sommes-nous (8.13)
   ------------------------------------------------------------------------------------------ */

export function AboutSection({
  id,
  title,
  image,
  paragraphs,
  ctaLabel,
  href,
}: {
  id: string;
  title: string;
  image: string | null;
  paragraphs: string[];
  ctaLabel: string | null;
  href: string | null;
}) {
  const headingId = `titre-${id}`;
  return (
    <HomeSection id={id} tone="white" label={headingId}>
      <Reveal className={`grid items-center gap-10 lg:gap-20 ${image ? "lg:grid-cols-2" : ""}`}>
        {image && (
          <div className="relative aspect-[4/3] overflow-hidden">
            <Image
              src={image}
              alt=""
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover"
            />
          </div>
        )}
        <div className={image ? "" : "mx-auto max-w-3xl text-center"}>
          <h2
            id={headingId}
            className="font-heading text-[20px] uppercase leading-snug tracking-[0.06em] md:text-[28px]"
          >
            {title}
          </h2>
          {paragraphs.map((p) => (
            <p key={p} className="mt-5 text-[15px] leading-relaxed text-text-muted">
              {p}
            </p>
          ))}
          {ctaLabel && href && (
            <Link
              href={href}
              className="mt-8 inline-block text-[13px] font-semibold uppercase tracking-[0.1em] underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
            >
              {ctaLabel}
            </Link>
          )}
        </div>
      </Reveal>
    </HomeSection>
  );
}

/* ------------------------------------------------------------------------------------------
   Comment acheter en 3 étapes (8.14)
   ------------------------------------------------------------------------------------------ */

const STEP_ICONS = [IconSearch, IconLock, IconTruck];

export function HowToBuySection({
  id,
  title,
  steps,
  ctaLabel,
  href,
}: {
  id: string;
  title: string;
  steps: Step[];
  ctaLabel: string | null;
  href: string | null;
}) {
  const headingId = `titre-${id}`;
  return (
    <HomeSection id={id} label={headingId}>
      <SectionHeading id={headingId} title={title} />
      <ol className="mx-auto grid max-w-[1200px] gap-12 md:grid-cols-3 md:gap-10">
        {steps.map((s, i) => {
          const Icon = STEP_ICONS[i] ?? IconSearch;
          return (
            <li key={s.title} className="text-center">
              <Reveal index={i}>
                <span className="relative mx-auto grid size-20 place-items-center rounded-full bg-bg-alt">
                  <Icon size={30} />
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 -top-1 grid size-7 place-items-center rounded-full bg-btn-bg text-[13px] font-semibold text-btn-text"
                  >
                    {i + 1}
                  </span>
                </span>
                <h3 className="mt-6 font-heading text-[17px] uppercase tracking-[0.06em]">
                  <span className="sr-only">Étape {i + 1} : </span>
                  {s.title}
                </h3>
                <p className="mx-auto mt-3 max-w-[340px] text-[15px] leading-relaxed text-text-muted">
                  {s.text}
                </p>
              </Reveal>
            </li>
          );
        })}
      </ol>
      {ctaLabel && href && (
        <p className="mt-12 text-center">
          <Link
            href={href}
            className="text-[13px] font-semibold uppercase tracking-[0.1em] underline underline-offset-4 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text"
          >
            {ctaLabel}
          </Link>
        </p>
      )}
    </HomeSection>
  );
}

/* ------------------------------------------------------------------------------------------
   FAQ (8.17), avis (8.16), texte SEO (8.18)
   ------------------------------------------------------------------------------------------ */

export function FaqSection({ id, title, items }: { id: string; title: string; items: QA[] }) {
  const headingId = `titre-${id}`;
  return (
    <HomeSection id={id} tone="white" label={headingId}>
      <SectionHeading id={headingId} title={title} />
      <Reveal className="mx-auto max-w-3xl">
        <Accordion>
          {items.map((q) => (
            <AccordionItem key={q.question} title={q.question}>
              <p>{q.answer}</p>
              {q.href && (
                <Link
                  href={q.href}
                  className="mt-3 inline-block text-text underline underline-offset-4 hover:no-underline"
                >
                  En savoir plus
                </Link>
              )}
            </AccordionItem>
          ))}
        </Accordion>
      </Reveal>
    </HomeSection>
  );
}

export function ReviewsSection({
  id,
  title,
  items,
}: {
  id: string;
  title: string;
  items: Review[];
}) {
  const headingId = `titre-${id}`;
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });
  return (
    <HomeSection id={id} label={headingId}>
      <SectionHeading id={headingId} title={title} />
      <ul className="grid gap-6 md:grid-cols-3">
        {items.map((r, i) => (
          <li key={r.author + i}>
            <Reveal index={i} as="figure" className="h-full bg-bg-alt p-8">
              <blockquote className="text-[15px] leading-relaxed">« {r.text} »</blockquote>
              <figcaption className="mt-5 text-[13px] font-semibold uppercase tracking-[0.1em]">
                {r.author}
                {r.date && !Number.isNaN(Date.parse(r.date)) && (
                  <span className="block font-normal normal-case tracking-normal text-text-muted">
                    {date.format(new Date(r.date))}
                  </span>
                )}
              </figcaption>
            </Reveal>
          </li>
        ))}
      </ul>
    </HomeSection>
  );
}

export function SeoTextSection({
  id,
  title,
  items,
}: {
  id: string;
  title: string;
  items: { title: string; html: string }[];
}) {
  const headingId = `titre-${id}`;
  return (
    <HomeSection id={id} label={headingId}>
      <SectionHeading id={headingId} title={title} />
      <div className="mx-auto max-w-3xl">
        <Accordion>
          {items.map((i) => (
            <AccordionItem key={i.title} title={i.title}>
              {/* Texte saisi par l'administrateur (éditeur riche), nettoyé à l'enregistrement. */}
              <div className="rich-text" dangerouslySetInnerHTML={{ __html: i.html }} />
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </HomeSection>
  );
}
