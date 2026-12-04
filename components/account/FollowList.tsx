"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { unfollowArtist } from "@/app/(site)/compte/actions";

/** Artistes suivis (spec 15) : liste et désabonnement. */
export function FollowList({ artists }: { artists: { id: string; name: string; slug: string }[] }) {
  const [list, setList] = useState(artists);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  if (!list.length) {
    return (
      <p className="text-text-muted">
        Vous ne suivez aucun artiste. Sur la fiche d&apos;une œuvre, « Suivre l&apos;artiste » vous
        prévient de ses nouvelles œuvres (un e-mail par jour au plus).
      </p>
    );
  }
  return (
    <>
      <ul className="divide-y divide-border border-y border-border">
        {list.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-4 py-3 text-[15px]">
            <Link href={`/collections/${a.slug}`} className="font-semibold hover:underline">
              {a.name}
            </Link>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await unfollowArtist(a.id);
                  if (r.ok) {
                    setList((l) => l.filter((x) => x.id !== a.id));
                    setMessage(`Vous ne suivez plus ${a.name}.`);
                  } else setMessage(r.message ?? "");
                })
              }
              className="text-[14px] underline underline-offset-4"
            >
              Ne plus suivre<span className="sr-only"> {a.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="text-[14px]">
        {message}
      </p>
    </>
  );
}
