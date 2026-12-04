import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderDetail } from "@/components/order/OrderDetail";
import { getCustomer } from "@/lib/auth";
import { loadOrderByNumber } from "@/lib/order/server";

/** Détail d'une commande dans l'espace client (spec 15) : réservé à son propriétaire. */
export default async function MyOrderPage({ params }: PageProps<"/compte/commandes/[numero]">) {
  const { numero } = await params;
  const customer = await getCustomer();
  const loaded = await loadOrderByNumber(decodeURIComponent(numero));
  if (!customer || !loaded || loaded.order.user_id !== customer.id) notFound();
  return (
    <div className="space-y-6">
      <Link href="/compte/commandes" className="text-[14px] underline underline-offset-4">
        ← Mes commandes
      </Link>
      <OrderDetail loaded={loaded} viewer="account" />
    </div>
  );
}
