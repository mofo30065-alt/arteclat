/**
 * Import du relevé bancaire (spec 16.2) : lecture d'un export CSV de banque française et
 * rapprochement avec les commandes en attente de virement. Module pur (testé) : rien n'est
 * validé automatiquement, l'administrateur confirme chaque proposition d'un clic.
 */

export type StatementLine = {
  /** Rang dans le fichier (à partir de 1, hors en-tête). */
  row: number;
  /** Date ISO « 2026-12-05 ». */
  date: string;
  label: string;
  /** Crédit en centimes (les débits sont ignorés). */
  amountCents: number;
  /** Rang de cette même ligne (date, montant, libellé) dans le fichier : distingue deux virements identiques. */
  occurrence: number;
};

export type AwaitingOrder = {
  id: string;
  number: string;
  payment_reference: string;
  total_cents: number;
  amount_received_cents: number;
  name: string;
};

export type Proposal = {
  line: StatementLine;
  order: AwaitingOrder | null;
  /** exact : référence et montant ; reference : référence seule ; amount : montant seul (à vérifier). */
  match: "exact" | "reference" | "amount" | "none";
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Découpe une ligne CSV (guillemets doublés gérés). */
export function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

/** « 1 350,00 », « +460.5 », « 1.350,00 », « -12,30 € » → centimes (signé) ; null si illisible. */
export function parseAmount(raw: string): number | null {
  let s = raw.replace(/[\s  €]|EUR/gi, "");
  if (!s) return null;
  const neg = s.startsWith("-") || (s.startsWith("(") && s.endsWith(")"));
  s = s.replace(/^[+\-(]|\)$/g, "");
  if (s.includes(",") && s.includes(".")) {
    // Le dernier séparateur est le séparateur décimal.
    s =
      s.lastIndexOf(",") > s.lastIndexOf(".")
        ? s.replace(/\./g, "").replace(",", ".")
        : s.replace(/,/g, "");
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, "");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  return neg ? -cents : cents;
}

/** « 05/12/2026 », « 5/12/26 », « 05-12-2026 », « 2026-12-05 » → « 2026-12-05 » ; null sinon. */
export function parseDate(raw: string): string | null {
  const s = raw.trim().slice(0, 10);
  let y: number, m: number, d: number;
  let r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (r) {
    [y, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  } else {
    r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(raw.trim().split(/\s/)[0] ?? "");
    if (!r) return null;
    [d, m, y] = [Number(r[1]), Number(r[2]), Number(r[3])];
    if (y < 100) y += 2000;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function findColumn(header: string[], ...candidates: RegExp[]): number {
  for (const re of candidates) {
    const i = header.findIndex((h) => re.test(norm(h)));
    if (i >= 0) return i;
  }
  return -1;
}

/**
 * Lit le relevé. Repère la ligne d'en-tête (date + montant ou crédit), le séparateur (« ; », « , »
 * ou tabulation) et ne garde que les crédits.
 */
export function parseStatement(text: string): { lines: StatementLine[]; error?: string } {
  const rows = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  for (let h = 0; h < Math.min(rows.length, 30); h++) {
    const raw = rows[h]!;
    const sep = [";", "\t", ","].find((c) => raw.includes(c));
    if (!sep) continue;
    const header = splitCsvLine(raw, sep);
    const dateCol = findColumn(
      header,
      /^date (de )?(l'?)?operation/,
      /^date comptable/,
      /^date$/,
      /date/,
    );
    const creditCol = findColumn(header, /^credit/, /credit/);
    const amountCol = findColumn(header, /^montant/, /montant/, /^amount/);
    const labelCol = findColumn(header, /^libelle/, /libelle/, /^description/, /detail/, /^label/);
    if (dateCol < 0 || labelCol < 0 || (creditCol < 0 && amountCol < 0)) continue;

    const lines: StatementLine[] = [];
    const seen = new Map<string, number>();
    for (let i = h + 1; i < rows.length; i++) {
      if (!rows[i]!.trim()) continue;
      const cells = splitCsvLine(rows[i]!, sep);
      const date = parseDate(cells[dateCol] ?? "");
      const amount =
        creditCol >= 0 && (cells[creditCol] ?? "").trim()
          ? Math.abs(parseAmount(cells[creditCol]!) ?? 0)
          : amountCol >= 0
            ? (parseAmount(cells[amountCol] ?? "") ?? 0)
            : 0;
      if (!date || amount <= 0) continue;
      // Libellé : la colonne libellé, complétée des colonnes de détail éventuelles.
      const label = [
        cells[labelCol],
        ...header.map((t, j) =>
          j !== labelCol && /detail|info|complement|reference/.test(norm(t)) ? cells[j] : "",
        ),
      ]
        .filter(Boolean)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      const id = `${date}|${amount}|${label}`;
      const occurrence = (seen.get(id) ?? 0) + 1;
      seen.set(id, occurrence);
      lines.push({ row: i - h, date, label, amountCents: amount, occurrence });
    }
    return { lines };
  }
  return {
    lines: [],
    error:
      "En-tête introuvable : le fichier doit contenir des colonnes date, libellé et montant (ou crédit).",
  };
}

const compact = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Propose une commande pour chaque crédit : référence de virement, puis montant exact. */
export function matchStatement(lines: StatementLine[], orders: AwaitingOrder[]): Proposal[] {
  return lines.map((line) => {
    const label = compact(line.label);
    const due = (o: AwaitingOrder) => o.total_cents - o.amount_received_cents;
    const byRef = orders.filter((o) => {
      const ref = compact(o.payment_reference);
      return ref.length >= 6 && (label.includes(ref) || label.includes(compact(o.number)));
    });
    if (byRef.length === 1) {
      const order = byRef[0]!;
      return { line, order, match: line.amountCents === due(order) ? "exact" : "reference" };
    }
    const byAmount = orders.filter((o) => due(o) === line.amountCents);
    if (byRef.length === 0 && byAmount.length === 1)
      return { line, order: byAmount[0]!, match: "amount" };
    return { line, order: null, match: "none" };
  });
}

/** Texte unique d'une ligne de relevé (l'empreinte, calculée côté serveur, empêche un double usage). */
export function lineFingerprint(
  line: Pick<StatementLine, "date" | "amountCents" | "label" | "occurrence">,
): string {
  return `${line.date}|${line.amountCents}|${line.label}|${line.occurrence}`;
}
