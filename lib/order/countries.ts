/**
 * Pays de livraison (spec 12.4) : tous acceptés, France par défaut. Hors Union européenne,
 * le client est prévenu que des droits et taxes d'importation peuvent être demandés.
 */

// ISO 3166-1 alpha-2 (pays et territoires habités).
const CODES =
  "AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW".split(
    " ",
  );

export const EU = new Set(
  "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split(" "),
);

const names = new Intl.DisplayNames(["fr"], { type: "region" });

export function countryName(code: string): string {
  try {
    return names.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function isCountry(code: string): boolean {
  return CODES.includes(code);
}

/** France d'abord, puis les autres pays par ordre alphabétique français. */
export function countryOptions(): { code: string; name: string }[] {
  const collator = new Intl.Collator("fr");
  const rest = CODES.filter((c) => c !== "FR")
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => collator.compare(a.name, b.name));
  return [{ code: "FR", name: countryName("FR") }, ...rest];
}

/** Hors Union européenne : droits et taxes d'importation possibles (spec 12.4, 24.3). */
export function outsideEu(code: string): boolean {
  return !EU.has(code.toUpperCase());
}
