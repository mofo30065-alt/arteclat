import Link from "next/link";
import { OrderList } from "@/components/account/OrderList";
import { myOrders } from "@/lib/account/data";

/** Mes commandes (spec 15). */
export default async function MyOrdersPage() {
  const orders = await myOrders();
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em]">Mes commandes</h1>
      {orders.length ? (
        <OrderList orders={orders} />
      ) : (
        <p className="text-text-muted">
          Aucune commande pour l&apos;instant. Une commande passée avec une autre adresse ?{" "}
          <Link href="/commande/suivi" className="text-text underline underline-offset-4">
            Suivre ma commande
          </Link>
        </p>
      )}
    </div>
  );
}
