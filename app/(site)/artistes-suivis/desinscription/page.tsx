import type { Metadata } from "next";
import { Suspense } from "react";
import { UnfollowConfirm } from "@/components/account/UnfollowConfirm";
import { verify } from "@/lib/security/sign";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Ne plus suivre un artiste",
  robots: { index: false, follow: false },
};

/** Lien « Ne plus suivre cet artiste » de l'e-mail 13 (D46). */
export default function UnfollowPage(props: PageProps<"/artistes-suivis/desinscription">) {
  return (
    <div className="mx-auto w-full max-w-[600px] px-4 py-14 sm:px-8">
      <h1 className="mb-6 font-heading text-[24px] uppercase tracking-[0.06em]">
        Ne plus suivre un artiste
      </h1>
      <Suspense>
        <Content {...props} />
      </Suspense>
    </div>
  );
}

async function Content({ searchParams }: PageProps<"/artistes-suivis/desinscription">) {
  const sp = await searchParams;
  const e = typeof sp.e === "string" ? sp.e.toLowerCase() : "";
  const a = typeof sp.a === "string" ? sp.a : "";
  const s = typeof sp.s === "string" ? sp.s : "";
  if (!e || !a || !verify(s, "follow", e, a)) {
    return (
      <p>Ce lien n&apos;est pas valide. Vous pouvez gérer vos abonnements depuis votre espace.</p>
    );
  }
  const { data } = await createAdminClient()
    .from("artists")
    .select("name")
    .eq("id", a)
    .maybeSingle();
  return <UnfollowConfirm e={e} a={a} s={s} artist={data?.name ?? "cet artiste"} />;
}
