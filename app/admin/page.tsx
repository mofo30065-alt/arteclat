import Link from "next/link";
import { ARTWORK_STATUS_LABELS } from "@/lib/admin/catalog";
import { nowMs } from "@/lib/admin/orders";
import { createClient } from "@/lib/supabase/server";

// Chaque page admin dépend de la session (contrôle dans le layout) : rendu bloquant assumé.
export const instant = false;

type VisitStats = {
  from: string;
  to: string;
  days: { day: string; visitors: number; views: number }[];
  top_pages: { path: string; views: number }[];
  top_artworks: { slug: string; title: string; views: number }[];
  referrers: { host: string; views: number }[];
  devices: Record<string, number>;
};

const PERIODS = [
  { value: 1, label: "Aujourd'hui" },
  { value: 7, label: "7 jours" },
  { value: 30, label: "30 jours" },
  { value: 365, label: "12 mois" },
];
const DEVICE_LABELS: Record<string, string> = {
  mobile: "Mobile",
  tablet: "Tablette",
  desktop: "Ordinateur",
};
const nf = new Intl.NumberFormat("fr-FR");
const shortDate = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Paris",
  }).format(new Date(iso));

/**
 * Tableau de bord (spec 16.1, périmètre du propriétaire D1-D2) : les commandes à traiter et les
 * visites du site. Aucune statistique de ventes.
 */
export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const sp = await searchParams;
  const period = PERIODS.find((p) => String(p.value) === sp.periode)?.value ?? 30;
  const supabase = await createClient();
  const [orders, stats, withdrawals, artworks, settings] = await Promise.all([
    supabase.from("orders").select("status, reserved_until"),
    supabase.rpc("admin_visit_stats", { p_days: period }),
    supabase
      .from("withdrawals")
      .select("id, order_id, first_name, last_name, created_at, acknowledged_at, orders ( number )")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("artworks")
      .select("id, title, status, created_at, artists ( name )")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.from("settings").select("data").eq("id", 1).single(),
  ]);
  if (orders.error) throw new Error(orders.error.message);
  const data = orders.data;
  const soon = nowMs() + 24 * 3_600_000;
  const awaiting = data.filter(
    (o) => o.status === "pending_payment" || o.status === "payment_partial",
  );
  const tiles = [
    {
      href: "/admin/commandes?onglet=attente",
      label: "En attente de virement",
      n: awaiting.length,
    },
    {
      href: "/admin/commandes?onglet=attente",
      label: "Réservations qui expirent sous 24 h",
      n: awaiting.filter((o) => new Date(o.reserved_until).getTime() < soon).length,
      urgent: true,
    },
    {
      href: "/admin/commandes?onglet=a-preparer",
      label: "À expédier",
      n: data.filter((o) => o.status === "paid" || o.status === "preparing").length,
    },
    {
      href: "/admin/commandes?onglet=retractations",
      label: "Rétractations à traiter",
      n: data.filter((o) => o.status === "withdrawal_requested").length,
      urgent: true,
    },
  ];
  const v = (stats.data ?? null) as VisitStats | null;
  const visitors = v?.days.reduce((s, d) => s + d.visitors, 0) ?? 0;
  const views = v?.days.reduce((s, d) => s + d.views, 0) ?? 0;
  const deviceTotal = Object.values(v?.devices ?? {}).reduce((s, n) => s + n, 0);
  const bank = ((settings.data?.data as Record<string, unknown> | undefined)?.bank ?? {}) as {
    is_demo?: boolean;
  };

  return (
    <div className="max-w-6xl space-y-10">
      {bank.is_demo === true && (
        <p role="alert" className="rounded-[6px] border border-error bg-white p-4 text-[14px]">
          <strong className="text-error">Coordonnées bancaires de démonstration.</strong>{" "}
          Enregistrez le véritable IBAN avant la mise en ligne :{" "}
          <Link href="/admin/parametres/banque" className="underline underline-offset-4">
            coordonnées bancaires
          </Link>
          .
        </p>
      )}

      <section aria-labelledby="a-traiter" className="space-y-4">
        <h1 id="a-traiter" className="font-heading text-2xl uppercase tracking-[0.06em]">
          À traiter
        </h1>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((t) => (
            <li key={t.label}>
              <Link
                href={t.href}
                className={`block h-full rounded-[6px] border bg-white p-5 hover:border-text ${
                  t.urgent && t.n > 0 ? "border-warning" : "border-border"
                }`}
              >
                <span className="block text-3xl font-semibold">{t.n}</span>
                <span className="text-[14px] text-text-muted">{t.label}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-[14px]">
          <Link href="/admin/commandes/releve" className="underline underline-offset-4">
            Importer un relevé bancaire
          </Link>{" "}
          pour rapprocher les virements reçus.
        </p>
      </section>

      <section aria-labelledby="visites" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="visites" className="font-heading text-xl uppercase tracking-[0.06em]">
            Visites du site
          </h2>
          <nav aria-label="Période" className="flex flex-wrap gap-2 text-[13px]">
            {PERIODS.map((p) => (
              <Link
                key={p.value}
                href={`/admin?periode=${p.value}`}
                aria-current={p.value === period ? "page" : undefined}
                className={`rounded-full border px-3 py-1 ${
                  p.value === period
                    ? "border-text bg-text text-white"
                    : "border-border bg-white hover:border-text"
                }`}
              >
                {p.label}
              </Link>
            ))}
          </nav>
        </div>
        {!v ? (
          <p className="text-[14px] text-text-muted">
            Statistiques de visite indisponibles pour le moment.
          </p>
        ) : (
          <>
            <ul className="grid gap-4 sm:grid-cols-3">
              <li className="rounded-[6px] border border-border bg-white p-5">
                <span className="block text-3xl font-semibold">{nf.format(visitors)}</span>
                <span className="text-[14px] text-text-muted">Visiteurs</span>
              </li>
              <li className="rounded-[6px] border border-border bg-white p-5">
                <span className="block text-3xl font-semibold">{nf.format(views)}</span>
                <span className="text-[14px] text-text-muted">Pages vues</span>
              </li>
              <li className="rounded-[6px] border border-border bg-white p-5">
                <span className="block text-[15px] font-semibold">
                  {deviceTotal
                    ? Object.entries(v.devices)
                        .sort((a, b) => b[1] - a[1])
                        .map(
                          ([d, n]) =>
                            `${DEVICE_LABELS[d] ?? "Autre"} ${Math.round((n / deviceTotal) * 100)} %`,
                        )
                        .join(" · ")
                    : "—"}
                </span>
                <span className="text-[14px] text-text-muted">Appareils</span>
              </li>
            </ul>
            <p className="text-[12px] text-text-muted">
              Mesure interne sans cookie : un visiteur est compté une fois par jour. Robots, espace
              client, commandes et vos propres visites ne sont pas comptés.
            </p>
            <div className="grid gap-4 lg:grid-cols-3">
              <RankTable
                caption="Pages les plus vues"
                rows={v.top_pages.map((p) => ({
                  key: p.path,
                  label: p.path,
                  href: p.path,
                  n: p.views,
                }))}
              />
              <RankTable
                caption="Œuvres les plus vues"
                rows={v.top_artworks.map((a) => ({
                  key: a.slug,
                  label: a.title,
                  href: `/oeuvres/${a.slug}`,
                  n: a.views,
                }))}
              />
              <RankTable
                caption="Provenance"
                rows={v.referrers.map((r) => ({
                  key: r.host,
                  label: r.host === "direct" ? "Accès direct" : r.host,
                  n: r.views,
                }))}
              />
            </div>
            {period > 1 && period <= 30 && (
              <details className="rounded-[6px] border border-border bg-white">
                <summary className="cursor-pointer px-4 py-3 text-[14px] font-semibold">
                  Détail par jour
                </summary>
                <table className="w-full text-left text-[13px]">
                  <thead className="border-y border-border text-[12px] uppercase tracking-[0.06em] text-text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-2">
                        Jour
                      </th>
                      <th scope="col" className="px-4 py-2 text-right">
                        Visiteurs
                      </th>
                      <th scope="col" className="px-4 py-2 text-right">
                        Pages vues
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...v.days].reverse().map((d) => (
                      <tr key={d.day} className="border-b border-border last:border-0">
                        <td className="px-4 py-2">{shortDate(d.day)}</td>
                        <td className="px-4 py-2 text-right">{nf.format(d.visitors)}</td>
                        <td className="px-4 py-2 text-right">{nf.format(d.views)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="retractations" className="space-y-3">
          <h2 id="retractations" className="font-heading text-[15px] uppercase tracking-[0.08em]">
            Dernières rétractations
          </h2>
          {withdrawals.data?.length ? (
            <ul className="divide-y divide-border rounded-[6px] border border-border bg-white text-[14px]">
              {withdrawals.data.map((w) => (
                <li key={w.id} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                  <Link
                    href={`/admin/commandes/${w.order_id}`}
                    className="underline underline-offset-4"
                  >
                    {w.orders?.number ?? "Commande"} ·{" "}
                    {[w.first_name, w.last_name].filter(Boolean).join(" ")}
                  </Link>
                  <span className="text-text-muted">
                    {shortDate(w.created_at)} ·{" "}
                    {w.acknowledged_at ? "accusé de réception envoyé" : "à traiter"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-text-muted">Aucune rétractation.</p>
          )}
        </section>

        <section aria-labelledby="oeuvres-recentes" className="space-y-3">
          <h2
            id="oeuvres-recentes"
            className="font-heading text-[15px] uppercase tracking-[0.08em]"
          >
            Œuvres ajoutées récemment
          </h2>
          {artworks.data?.length ? (
            <ul className="divide-y divide-border rounded-[6px] border border-border bg-white text-[14px]">
              {artworks.data.map((a) => (
                <li key={a.id} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                  <Link href={`/admin/oeuvres/${a.id}`} className="underline underline-offset-4">
                    {a.title}
                    {a.artists?.name ? ` · ${a.artists.name}` : ""}
                  </Link>
                  <span className="text-text-muted">
                    {ARTWORK_STATUS_LABELS[a.status] ?? a.status}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-text-muted">Aucune œuvre.</p>
          )}
          <Link
            href="/admin/oeuvres/nouvelle"
            className="inline-block text-[14px] underline underline-offset-4"
          >
            Ajouter une œuvre
          </Link>
        </section>
      </div>
    </div>
  );
}

function RankTable({
  caption,
  rows,
}: {
  caption: string;
  rows: { key: string; label: string; href?: string; n: number }[];
}) {
  return (
    <table className="w-full rounded-[6px] border border-border bg-white text-left text-[13px]">
      <caption className="px-4 pb-2 text-left text-[13px] font-semibold">{caption}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Élément</th>
          <th scope="col">Vues</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-b border-border last:border-0">
            <td className="max-w-0 truncate px-4 py-2">
              {r.href ? (
                <Link href={r.href} target="_blank" className="underline-offset-4 hover:underline">
                  {r.label}
                </Link>
              ) : (
                r.label
              )}
            </td>
            <td className="w-16 px-4 py-2 text-right">{nf.format(r.n)}</td>
          </tr>
        ))}
        {rows.length === 0 && (
          <tr>
            <td colSpan={2} className="px-4 py-3 text-text-muted">
              Pas encore de données.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
