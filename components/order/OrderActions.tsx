"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { cancelMyOrder, inviteToAccount } from "@/lib/order/customer-actions";

/**
 * « Annuler ma commande » (spec 12.9, 15) : commande non payée uniquement. Deux temps pour éviter
 * une annulation par mégarde ; l'œuvre est libérée aussitôt.
 */
export function CancelOrderButton({ number, token }: { number: string; token: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm">("idle");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function cancel() {
    start(async () => {
      const r = await cancelMyOrder(number, token);
      setMessage({ ok: r.ok, text: r.message ?? "" });
      if (r.ok) router.refresh();
      else setStep("idle");
    });
  }

  return (
    <div className="space-y-3">
      {step === "idle" ? (
        <button
          type="button"
          onClick={() => setStep("confirm")}
          className="text-[14px] underline underline-offset-4 hover:text-text-muted"
        >
          Annuler ma commande
        </button>
      ) : (
        <div
          role="group"
          aria-labelledby="annuler-titre"
          className="rounded-[6px] border border-border bg-bg-alt p-4 text-[15px]"
        >
          <p id="annuler-titre" className="mb-3 font-semibold">
            Annuler la commande {number} ? L&apos;œuvre sera remise en vente immédiatement.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={cancel} disabled={pending}>
              {pending ? "Annulation…" : "Oui, annuler ma commande"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setStep("idle")}
              disabled={pending}
              autoFocus
            >
              Non, garder ma commande
            </Button>
          </div>
        </div>
      )}
      <p role="status" className={message?.ok ? "text-success" : "text-error"}>
        {message?.text}
      </p>
    </div>
  );
}

/** « Créez votre espace en un clic » (12.6, point 11) : lien magique envoyé à l'adresse de la commande. */
export function AccountInvite({
  number,
  token,
  email,
}: {
  number: string;
  token: string;
  email: string;
}) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      {!message?.ok && (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await inviteToAccount(number, token);
              setMessage({ ok: r.ok, text: r.message ?? "" });
            })
          }
        >
          {pending ? "Envoi…" : `Recevoir mon lien à ${email}`}
        </Button>
      )}
      <p role="status" className={message?.ok ? "font-semibold" : "text-error"}>
        {message?.text}
      </p>
    </div>
  );
}
