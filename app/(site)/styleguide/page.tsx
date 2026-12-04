import type { Metadata } from "next";
import { ProductCard, type ProductCardData } from "@/components/catalog/ProductCard";
import { Accordion, AccordionItem } from "@/components/ui/Accordion";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Price } from "@/components/ui/Price";

export const metadata: Metadata = {
  title: "Guide de style",
  robots: { index: false, follow: false },
};

const cards: ProductCardData[] = [
  {
    slug: "demo-disponible",
    href: "#",
    title: "Masque à gaz",
    artist: "Artiste factice",
    typeLabel: "Tableau",
    dimensions: "60 × 60 cm",
    priceCents: 45000,
    status: "available",
  },
  {
    slug: "demo-reservee",
    href: "#",
    title: "Œuvre réservée",
    artist: "Artiste factice",
    typeLabel: "Édition d'art",
    dimensions: "41 × 51 cm",
    priceCents: 8000,
    compareAtCents: 9500,
    status: "reserved",
  },
  {
    slug: "demo-vendue",
    href: "#",
    title: "Œuvre vendue",
    artist: "Artiste factice",
    typeLabel: "Sculpture",
    dimensions: "30 × 40 × 12 cm",
    priceCents: 135000,
    status: "sold",
  },
];

const colors = [
  ["--bg", "#EFEFEF"],
  ["--bg-alt", "#FFFFFF"],
  ["--bg-dark", "#1C1C1C"],
  ["--text-muted", "#5C5C5C"],
  ["--border", "#CFCFCF"],
  ["--btn-secondary-bg", "#F8F3F2"],
  ["--success", "#1F7A4D"],
  ["--warning", "#B26A00"],
  ["--error", "#B3261E"],
  ["--gold", "#B8892E"],
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border py-10">
      <h2 className="mb-6 font-heading text-lg uppercase tracking-[0.06em]">{title}</h2>
      {children}
    </section>
  );
}

export default function StyleguidePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-12 md:px-8">
      <p className="text-[12px] uppercase tracking-[0.12em] text-text-muted">– Phase 1 –</p>
      <h1 className="font-heading text-3xl uppercase tracking-[0.06em]">
        Guide de style Art Éclat
      </h1>

      <Section title="Couleurs">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {colors.map(([name, hex]) => (
            <li key={name} className="text-[13px]">
              <span
                className="mb-2 block h-16 rounded-[6px] border border-border"
                style={{ background: hex }}
              />
              <code>{name}</code>
              <br />
              <span className="text-text-muted">{hex}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Typographie">
        <p className="text-[12px] uppercase tracking-[0.12em] text-text-muted">
          – Limitées et numérotées –
        </p>
        <p className="font-heading text-[28px] uppercase tracking-[0.06em]">
          Les éditions d&apos;art
        </p>
        <p className="mt-2 max-w-prose">
          Texte courant en Nunito 15 px, interligne 1,6. Prix au format français :{" "}
          <strong>
            <Price cents={135000} />
          </strong>{" "}
          ou <Price cents={4990} />.
        </p>
      </Section>

      <Section title="Boutons">
        <div className="flex flex-wrap items-center gap-4">
          <Button>Ajouter au panier</Button>
          <Button variant="secondary">♡ Ajouter à ma sélection</Button>
          <Button variant="outline">Suivre</Button>
          <Button disabled>Indisponible</Button>
        </div>
      </Section>

      <Section title="Champs">
        <div className="grid max-w-2xl gap-6 sm:grid-cols-2">
          <Field label="Adresse e-mail" type="email" placeholder="vous@exemple.fr" />
          <Field label="Téléphone" hint="Utile au transporteur." type="tel" />
          <Field label="Code postal" error="Code postal invalide." defaultValue="7500" />
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-3">
          <Badge>Vendu</Badge>
          <Badge>Réservée</Badge>
          <Badge tone="warning">En attente de virement</Badge>
          <Badge tone="success">Paiement reçu</Badge>
        </div>
      </Section>

      <Section title="Accordéon">
        <div className="max-w-xl">
          <Accordion>
            <AccordionItem title="À propos de l'œuvre" defaultOpen>
              Paragraphe descriptif de l&apos;œuvre, repris de la fiche.
            </AccordionItem>
            <AccordionItem title="Livraison, paiement & rétractation">
              Emballage spécifique, transport assuré, forfait de 60 €. Paiement par virement. 14
              jours pour changer d&apos;avis.
            </AccordionItem>
          </Accordion>
        </div>
      </Section>

      <Section title="Cartes œuvres (factices)">
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
          {cards.map((card) => (
            <ProductCard key={card.title} data={card} />
          ))}
        </div>
      </Section>
    </div>
  );
}
