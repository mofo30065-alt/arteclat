import { ViewTransition } from "react";

/**
 * Transition de page (spec 6.1). Un template est recréé à chaque navigation : l'ancienne page
 * sort en fondu (150 ms), la nouvelle entre (250 ms, Y 8 px → 0). L'en-tête, nommé
 * « site-header », reste immobile. Styles : globals.css.
 */
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div className="flex flex-1 flex-col">{children}</div>
    </ViewTransition>
  );
}
