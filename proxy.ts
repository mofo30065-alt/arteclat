import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { orderTokenValid } from "@/lib/order/token";

/**
 * Rafraîchit la session Supabase à chaque requête de page (spec 4.1, Auth).
 * La vérification des droits admin se fait dans app/bif/(gestion)/layout.tsx et par la RLS,
 * jamais seulement ici.
 */
export async function proxy(request: NextRequest) {
  // Instructions de virement : lien sans jeton valide → vraie réponse 404, avant tout rendu
  // (la page, rendue en flux, ne pourrait plus changer le code HTTP).
  const confirmation =
    /^\/commande\/confirmation\/([^/]+)(?:\/(?:proforma|facture|certificat\/\d+))?\/?$/.exec(
      request.nextUrl.pathname,
    );
  if (
    confirmation &&
    !(await orderTokenValid(
      decodeURIComponent(confirmation[1]!),
      request.nextUrl.searchParams.get("t"),
    ))
  ) {
    return NextResponse.rewrite(new URL("/commande/introuvable", request.url), { status: 404 });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // Valide le jeton et le renouvelle si besoin (écrit via setAll).
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    // Tout sauf les fichiers statiques, les images optimisées, les icônes et la mesure d'audience.
    "/((?!_next/static|_next/image|api/vue|brand/|favicon.ico|icon.svg|apple-icon.png|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)",
  ],
};
