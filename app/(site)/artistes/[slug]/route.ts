import { getCategories } from "@/lib/catalog/data";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * Adresse d'artiste de la spec (`/artistes/[slug]`, 20.1) : redirection permanente vers sa
 * collection, qui est la page de l'artiste (D81). Liens des menus et de l'accueil compris.
 */
export async function GET(request: Request, { params }: RouteContext<"/artistes/[slug]">) {
  const { slug } = await params;
  const artists = (await getCategories()).filter((c) => c.kind === "artiste");
  let target = artists.find((c) => c.slug === slug);
  if (!target) {
    const { data } = await createPublicClient()
      .from("artists")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (data) target = artists.find((c) => c.rule.artist_id === data.id);
  }
  const url = new URL(target ? `/collections/${target.slug}` : "/artistes", request.url);
  return Response.redirect(url, target ? 308 : 307);
}
