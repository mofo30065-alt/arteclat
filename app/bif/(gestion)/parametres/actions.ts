"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { refresh, updateTag } from "next/cache";
import { after } from "next/server";
import type { ActionState } from "@/lib/admin/form";
import { adminSession, failed, FORBIDDEN } from "@/lib/admin/guard";
import { bankErrorMessage, settingsPatchFromForm } from "@/lib/admin/settings";
import type { Json } from "@/lib/database.types";
import { processOutbox } from "@/lib/email/outbox";
import { publicEnv } from "@/lib/env";
import { allowRequest, clientIp } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";

/** Paramètres (spec 16.7), hors coordonnées bancaires. */
export async function saveSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { patch, errors } = settingsPatchFromForm(fd);
  if (!patch) return { ok: false, errors, message: "Corrigez les champs signalés." };
  const { error } = await session.supabase.rpc("update_settings", {
    p_patch: patch as Json,
    p_ip: (await clientIp()) ?? undefined,
  });
  if (error) return failed("paramètres", error);
  updateTag("settings");
  refresh();
  return { ok: true, message: "Paramètres enregistrés. Le site est à jour." };
}

/**
 * Coordonnées bancaires (spec 16.7, D4) : mot de passe ressaisi, IBAN saisi deux fois. Le mot de
 * passe est revérifié auprès de Supabase Auth (session jetable, rien n'est conservé), puis la
 * fonction `update_bank_details` est appelée avec la clé serveur : elle valide l'IBAN, écrit le
 * journal, prévient l'administrateur (A3) et les clients dont la commande attend un virement.
 */
export async function saveBankDetails(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const session = await adminSession();
  if (!session) return FORBIDDEN;
  const { admin } = session;
  const ip = await clientIp();
  if (!(await allowRequest("admin-bank", ip, 5, 15 * 60))) {
    return { ok: false, message: "Trop de tentatives. Patientez quinze minutes." };
  }

  const password = String(fd.get("password") ?? "");
  if (!password || !admin.email) return { ok: false, errors: ["Saisissez votre mot de passe."] };
  const verifier = createSupabaseClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: check, error: authError } = await verifier.auth.signInWithPassword({
    email: admin.email,
    password,
  });
  if (authError || check.user?.id !== admin.id) {
    return { ok: false, errors: ["Mot de passe incorrect."] };
  }
  await verifier.auth.signOut({ scope: "local" });

  const { data, error } = await createAdminClient().rpc("update_bank_details", {
    p_actor: admin.id,
    p_account_holder: String(fd.get("account_holder") ?? ""),
    p_iban: String(fd.get("iban") ?? ""),
    p_iban_confirmation: String(fd.get("iban_confirmation") ?? ""),
    p_bic: String(fd.get("bic") ?? ""),
    p_bank_name: String(fd.get("bank_name") ?? ""),
    p_ip: ip ?? undefined,
  });
  if (error) {
    const message = bankErrorMessage(error.message);
    if (message.startsWith("La modification")) console.error("Admin, IBAN :", error.message);
    return { ok: false, errors: [message] };
  }

  after(async () => {
    try {
      await processOutbox({ limit: 50 });
    } catch (e) {
      console.error("Envoi des e-mails après changement d'IBAN :", e);
    }
  });
  updateTag("settings");
  refresh();
  const notified = Number(
    (data as { pending_orders_notified?: number } | null)?.pending_orders_notified ?? 0,
  );
  return {
    ok: true,
    message:
      `Coordonnées bancaires enregistrées. Une alerte a été envoyée à l'adresse administrateur` +
      (notified
        ? ` et ${notified} client${notified > 1 ? "s" : ""} en attente de virement ${notified > 1 ? "ont été prévenus" : "a été prévenu"}.`
        : "."),
  };
}
