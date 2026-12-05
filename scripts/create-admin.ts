/**
 * Crée (ou promeut) un compte administrateur Art Éclat.
 * Usage : npm run admin:create
 * Demande l'e-mail et le mot de passe dans le terminal (le mot de passe n'est pas affiché).
 * Nécessite NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY dans .env.local.
 */
import { createClient } from "@supabase/supabase-js";
import * as readline from "node:readline";
import { stdin, stdout } from "node:process";

const MIN_PASSWORD_LENGTH = 12;

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: stdin, output: stdout, terminal: true });
    if (hidden) {
      // Masque la saisie : on n'écrit que la question, pas les caractères tapés.
      const rlAny = rl as unknown as { _writeToOutput: (s: string) => void };
      rlAny._writeToOutput = (s: string) => {
        if (s.includes(question)) stdout.write(question);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    console.error(
      "Il manque NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY dans .env.local.\n" +
        "Ajoutez la clé secrète (Supabase > Project Settings > API Keys > secret).",
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log("Création d'un compte administrateur Art Éclat\n");
  const email = (await ask("E-mail : ")).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error("Adresse e-mail invalide.");
    process.exit(1);
  }
  const password = await ask(`Mot de passe (${MIN_PASSWORD_LENGTH} caractères minimum) : `, true);
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(`Mot de passe trop court (${MIN_PASSWORD_LENGTH} caractères minimum).`);
    process.exit(1);
  }
  const confirmation = await ask("Confirmez le mot de passe : ", true);
  if (confirmation !== password) {
    console.error("Les deux mots de passe ne correspondent pas.");
    process.exit(1);
  }

  let userId: string | undefined;
  const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });

  if (created.data.user) {
    userId = created.data.user.id;
    console.log("Compte créé.");
  } else {
    // Compte existant : on le retrouve, on met à jour le mot de passe et on le promeut.
    for (let page = 1; !userId; page++) {
      const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      userId = data.users.find((u) => u.email?.toLowerCase() === email)?.id;
      if (data.users.length < 200) break;
    }
    if (!userId) {
      console.error(
        `Impossible de créer le compte : ${created.error?.message ?? "erreur inconnue"}`,
      );
      process.exit(1);
    }
    const updated = await supabase.auth.admin.updateUserById(userId, { password });
    if (updated.error) throw updated.error;
    console.log("Compte existant : mot de passe mis à jour.");
  }

  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, role: "admin" }, { onConflict: "id" });
  if (error) throw error;

  console.log(`\n${email} est administrateur. Connexion : /bif (page de connexion : /bif/connexion).`);
}

main().catch((err: unknown) => {
  console.error("Erreur :", err instanceof Error ? err.message : err);
  process.exit(1);
});
