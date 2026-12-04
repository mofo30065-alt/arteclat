import Link from "next/link";
import { OrderList } from "@/components/account/OrderList";
import { myOrders } from "@/lib/account/data";

const ACTIVE = new Set(["pending_payment", "payment_partial", "paid", "preparing", "shipped"]);

/** Tableau de bord (spec 15) : commandes en cours, compte à rebours, raccourcis. */
export default async function AccountHome() {
  const orders = await myOrders();
  const active = orders.filter((o) => ACTIVE.has(o.status));
  return (
    <div className="space-y-10">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em]">Tableau de bord</h1>
      <section aria-labelledby="en-cours" className="space-y-4">
        <h2 id="en-cours" className="font-heading text-lg uppercase tracking-[0.06em]">
          Commandes en cours
        </h2>
        {active.length ? (
          <OrderList orders={active} />
        ) : (
          <p className="text-text-muted">
            Aucune commande en cours.{" "}
            <Link href="/collections/nouveautes" className="text-text underline underline-offset-4">
              Découvrir les nouveautés
            </Link>
          </p>
        )}
      </section>
      <section aria-labelledby="raccourcis">
        <h2 id="raccourcis" className="sr-only">
          Raccourcis
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {[
            ["/compte/commandes", "Toutes mes commandes"],
            ["/compte/collection", "Ma collection et mes certificats"],
            ["/compte/coordonnees-bancaires", "Nos coordonnées bancaires officielles"],
          ].map(([href, label]) => (
            <li key={href}>
              <Link
                href={href!}
                className="block h-full rounded-[6px] border border-border p-4 text-[15px] font-semibold hover:border-text"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
