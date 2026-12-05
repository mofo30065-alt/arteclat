import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { signOut } from "@/app/bif/connexion/actions";
import { AdminNav } from "@/components/admin/AdminNav";

// Le contrôle d'accès doit s'exécuter avant tout envoi de la réponse : un non-admin est renvoyé
// vers la connexion (D89) sans voir la moindre page d'administration. Pas de rendu instantané.
// L'adresse /bif n'est qu'une couche de discrétion : la vraie protection reste ce contrôle et la RLS.
export const instant = false;

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/bif">) {
  const admin = await getAdmin();
  if (!admin) redirect("/bif/connexion");

  return (
    <div className="flex min-h-full flex-1 flex-col bg-bg-alt">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-6">
          <Link href="/bif" className="font-heading text-sm uppercase tracking-[0.12em]">
            Art Éclat · Administration
          </Link>
          <Link
            href="/"
            target="_blank"
            className="text-sm text-text-muted underline-offset-4 hover:underline"
          >
            Voir le site
          </Link>
        </div>
        <div className="flex items-center gap-4 text-sm text-text-muted">
          <span>{admin.email}</span>
          <form action={signOut}>
            <button type="submit" className="underline underline-offset-4 hover:text-text">
              Se déconnecter
            </button>
          </form>
        </div>
      </header>
      <AdminNav />
      <div className="flex-1 px-6 py-8">{children}</div>
    </div>
  );
}
