import { FollowList } from "@/components/account/FollowList";
import { createClient } from "@/lib/supabase/server";

/** Artistes suivis (spec 15). Les abonnements faits avant le compte y sont rattachés. */
export default async function FollowedArtistsPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("artist_follows")
    .select("artist_id, artists ( name, slug )")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const artists = (data ?? []).flatMap((f) =>
    f.artists ? [{ id: f.artist_id, name: f.artists.name, slug: f.artists.slug }] : [],
  );
  return (
    <div className="space-y-6">
      <h1 className="font-heading text-[24px] uppercase tracking-[0.06em]">Artistes suivis</h1>
      <FollowList artists={artists} />
    </div>
  );
}
