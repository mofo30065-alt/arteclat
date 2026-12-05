import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { signOut } from "@/app/connexion/actions";
import { AdminNav } from "@/components/admin/AdminNav";

// Le contrôle d'accès doit s'exécuter avant tout envoi de la réponse, pour renvoyer un vrai 404
// aux non-admins (spec 21, phase 9) : pas de rendu instantané pour ce segment.
export const instant = false;

export const metadata: Metadata = {
  title: "Administration",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const admin = await getAdmin();
  if (!admin) notFound();

  return (
    <div className="flex min-h-full flex-1 flex-col bg-bg-alt">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <div className="flex items-center gap-6">
          <Link href="/admin" className="font-heading text-sm uppercase tracking-[0.12em]">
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
