"use client";

import { useId, useRef, useState } from "react";

type Command = { label: string; title: string; cmd: string; value?: string };

const COMMANDS: Command[] = [
  { label: "G", title: "Gras", cmd: "bold" },
  { label: "I", title: "Italique", cmd: "italic" },
  { label: "Titre", title: "Intertitre", cmd: "formatBlock", value: "<h2>" },
  { label: "Sous-titre", title: "Sous-intertitre", cmd: "formatBlock", value: "<h3>" },
  { label: "¶", title: "Paragraphe", cmd: "formatBlock", value: "<p>" },
  { label: "• Liste", title: "Liste à puces", cmd: "insertUnorderedList" },
  { label: "1. Liste", title: "Liste numérotée", cmd: "insertOrderedList" },
  { label: "Lien", title: "Ajouter un lien", cmd: "createLink" },
  { label: "Sans lien", title: "Retirer le lien", cmd: "unlink" },
  { label: "Effacer", title: "Effacer la mise en forme", cmd: "removeFormat" },
];

/**
 * Éditeur de texte riche de l'administration (spec 16.2, 16.6) : gras, italique, intertitres,
 * listes, liens. Le HTML produit est assaini par le serveur à l'enregistrement (lib/admin/html).
 * Barre d'outils utilisable au clavier ; Ctrl+B / Ctrl+I fonctionnent dans la zone de texte.
 */
export function RichTextEditor({
  label,
  name,
  defaultValue,
  hint,
  minHeight = 160,
}: {
  label: string;
  name: string;
  defaultValue?: string | null;
  hint?: string;
  minHeight?: number;
}) {
  const id = useId();
  const area = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(defaultValue ?? "");
  const [initial] = useState(defaultValue ?? "");
  const [source, setSource] = useState(false);

  const sync = () => setHtml(area.current?.innerHTML ?? "");
  const exec = (cmd: string, value?: string) => {
    area.current?.focus();
    document.execCommand(cmd, false, value);
    sync();
  };

  const run = (c: Command) => {
    if (c.cmd === "createLink") {
      const url = window.prompt("Adresse du lien (https://… ou /page) :");
      if (url) exec("createLink", url);
    } else exec(c.cmd, c.value);
  };

  return (
    <div className="flex flex-col gap-1">
      <span id={`${id}-label`} className="text-[13px] font-semibold">
        {label}
      </span>
      <div className="rounded-[6px] border border-border bg-white">
        <div
          role="toolbar"
          aria-label={`Mise en forme : ${label}`}
          className="flex flex-wrap gap-1 border-b border-border p-1.5"
        >
          {!source &&
            COMMANDS.map((c) => (
              <button
                key={c.title}
                type="button"
                title={c.title}
                aria-label={c.title}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => run(c)}
                className="h-8 rounded-[4px] px-2 text-[12px] font-semibold hover:bg-bg focus-visible:outline-2 focus-visible:outline-text"
              >
                {c.label}
              </button>
            ))}
          <button
            type="button"
            aria-pressed={source}
            onClick={() => {
              if (source && area.current) area.current.innerHTML = html;
              setSource(!source);
            }}
            className="ml-auto h-8 rounded-[4px] px-2 text-[12px] hover:bg-bg focus-visible:outline-2 focus-visible:outline-text"
          >
            {source ? "Revenir à l'éditeur" : "HTML"}
          </button>
        </div>
        {source ? (
          <textarea
            aria-labelledby={`${id}-label`}
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            style={{ minHeight }}
            className="w-full p-3 font-mono text-[12px] focus-visible:outline-none"
          />
        ) : null}
        <div
          ref={area}
          role="textbox"
          aria-multiline="true"
          aria-labelledby={`${id}-label`}
          aria-describedby={hint ? `${id}-hint` : undefined}
          contentEditable
          suppressContentEditableWarning
          onInput={sync}
          onBlur={sync}
          dangerouslySetInnerHTML={{ __html: initial }}
          style={{ minHeight }}
          hidden={source}
          className="rich-text p-3 text-[14px] focus-visible:outline-none"
        />
      </div>
      {hint && (
        <span id={`${id}-hint`} className="text-[12px] text-text-muted">
          {hint}
        </span>
      )}
      <input type="hidden" name={name} value={html} />
    </div>
  );
}
