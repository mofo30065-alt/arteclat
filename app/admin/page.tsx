// Tableau de bord provisoire (phase 1). Visites : phase 9 ; commandes : phases 8-9 ;
// coordonnées bancaires : phase 7 (docs/DECISIONS.md).

// Chaque page admin dépend de la session (contrôle dans le layout) : rendu bloquant assumé.
export const instant = false;

export default function AdminHome() {
  return (
    <section className="max-w-2xl">
      <h1 className="font-heading text-2xl uppercase tracking-[0.06em]">Tableau de bord</h1>
      <p className="mt-4 text-text-muted">
        Vous êtes connecté en tant qu&apos;administrateur. Les modules arrivent au fil des phases :
      </p>
      <ul className="mt-4 list-disc space-y-1 pl-6 text-text-muted">
        <li>Coordonnées de paiement (IBAN) : phase 7</li>
        <li>Commandes et paiements en attente : phase 8</li>
        <li>Visites du site : phase 9</li>
      </ul>
    </section>
  );
}
