/**
 * Typographie française (CLAUDE.md, règle 3) : espace insécable avant « : ; ! ? » et à
 * l'intérieur des guillemets « ». Les textes saisis dans l'admin peuvent contenir des espaces
 * ordinaires (ou aucune espace) : on les corrige à l'affichage.
 * Les adresses (« https:// ») et les heures (« 10:30 ») ne sont pas touchées.
 */
const NBSP = " ";
const NNBSP = " ";

export function frenchSpacing(text: string): string {
  return (
    text
      // « : » suivi d'une espace ou en fin de texte (donc ni « :// » ni « 10:30 »).
      .replace(/(\S)[   ]*:(?=\s|$)/gu, `$1${NBSP}:`)
      .replace(/(\S)[   ]*([;!?])(?=\s|$|[»)!?])/gu, (_m, c: string, p: string) =>
        c === "!" || c === "?" ? `${c}${p}` : `${c}${NNBSP}${p}`,
      )
      .replace(/«[   ]*/gu, `«${NBSP}`)
      .replace(/[   ]*»/gu, `${NBSP}»`)
  );
}
