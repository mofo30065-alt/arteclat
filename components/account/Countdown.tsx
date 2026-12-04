"use client";

import { useEffect, useState } from "react";

function remaining(until: string, now: number) {
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return "réservation terminée";
  const h = Math.floor(ms / 3_600_000);
  const d = Math.floor(h / 24);
  if (d >= 1) return `encore ${d} jour${d > 1 ? "s" : ""} et ${h % 24} h`;
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `encore ${h} h ${String(m).padStart(2, "0")}`;
}

/** Compte à rebours de réservation (spec 15), mis à jour chaque minute. */
export function Countdown({ until }: { until: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- heure du navigateur, après l'hydratation
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (now === null) return null;
  return <span>{remaining(until, now)}</span>;
}
