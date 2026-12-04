"use client";

import { useActionState, useState, useTransition } from "react";
import {
  deleteAccount,
  setNewsletter,
  updateProfile,
  type FormState,
} from "@/app/(site)/compte/actions";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

type Profile = { first_name: string; last_name: string; phone: string; email: string };

/** Mes informations (spec 15) : identité, téléphone, newsletter, suppression du compte. */
export function ProfileForms({ profile, newsletter }: { profile: Profile; newsletter: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, {});
  const [del, delAction, deleting] = useActionState<FormState, FormData>(deleteAccount, {});
  const [subscribed, setSubscribed] = useState(newsletter);
  const [nlMessage, setNlMessage] = useState("");
  const [nlPending, start] = useTransition();

  return (
    <div className="space-y-12">
      <form action={action} noValidate className="max-w-lg space-y-5">
        <h2 className="font-heading text-lg uppercase tracking-[0.06em]">Identité</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Prénom"
            name="first_name"
            autoComplete="given-name"
            defaultValue={profile.first_name}
            error={state.errors?.first_name}
          />
          <Field
            label="Nom"
            name="last_name"
            autoComplete="family-name"
            defaultValue={profile.last_name}
            error={state.errors?.last_name}
          />
        </div>
        <Field
          label="Téléphone"
          name="phone"
          type="tel"
          autoComplete="tel"
          defaultValue={profile.phone}
          error={state.errors?.phone}
        />
        <p className="text-[14px] text-text-muted">
          Adresse e-mail : <span className="text-text">{profile.email}</span>
        </p>
        <p role="status" className={state.ok ? "text-success" : "text-error"}>
          {state.message}
        </p>
        <Button type="submit" disabled={pending}>
          {pending ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </form>

      <section className="max-w-lg space-y-3">
        <h2 className="font-heading text-lg uppercase tracking-[0.06em]">Newsletter</h2>
        <label className="flex items-center gap-3 text-[15px]">
          <input
            type="checkbox"
            className="size-5 accent-text"
            checked={subscribed}
            disabled={nlPending}
            onChange={(e) => {
              const next = e.target.checked;
              start(async () => {
                const r = await setNewsletter(next);
                if (r.ok) setSubscribed(next);
                setNlMessage(r.message ?? "");
              });
            }}
          />
          Recevoir la newsletter Art Éclat (nouveautés, expositions)
        </label>
        <p role="status" className="text-[14px]">
          {nlMessage}
        </p>
      </section>

      <form
        action={delAction}
        className="max-w-lg space-y-4 rounded-[6px] border border-error/40 p-5"
      >
        <h2 className="font-heading text-lg uppercase tracking-[0.06em]">Supprimer mon compte</h2>
        <p className="text-[14px]">
          Votre compte, vos favoris et vos abonnements aux artistes sont supprimés. Vos commandes
          restent conservées par la galerie pour ses obligations comptables (10 ans), sans être
          rattachées à un compte. Vous pourrez toujours les suivre par « Suivre ma commande ».
        </p>
        <Field
          label="Pour confirmer, saisissez SUPPRIMER"
          name="confirm"
          autoComplete="off"
          error={del.errors?.confirm}
        />
        <p role="status" className="text-error">
          {del.message}
        </p>
        <Button type="submit" variant="outline" disabled={deleting}>
          {deleting ? "Suppression…" : "Supprimer définitivement mon compte"}
        </Button>
      </form>
    </div>
  );
}
