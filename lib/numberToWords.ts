import type { Currency, Lang } from "./types";
import { CURRENCIES } from "./types";

const FR_UNITS = [
  "zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit",
  "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize",
  "dix-sept", "dix-huit", "dix-neuf",
];

const FR_TENS: Record<number, string> = {
  20: "vingt",
  30: "trente",
  40: "quarante",
  50: "cinquante",
  60: "soixante",
  70: "soixante",
  80: "quatre-vingt",
  90: "quatre-vingt",
};

function frUnder100(n: number): string {
  if (n < 20) return FR_UNITS[n];
  const tens = Math.floor(n / 10) * 10;
  const units = n % 10;
  if (n < 70) {
    if (units === 0) return FR_TENS[tens];
    if (units === 1) return `${FR_TENS[tens]} et un`;
    return `${FR_TENS[tens]}-${FR_UNITS[units]}`;
  }
  // 70..79: soixante-dix..soixante-dix-neuf (with et-onze for 71)
  if (n < 80) {
    if (n === 71) return "soixante et onze";
    return `soixante-${FR_UNITS[n - 60]}`;
  }
  // 80..99
  if (n === 80) return "quatre-vingts";
  if (n < 90) return `quatre-vingt-${FR_UNITS[n - 80]}`;
  return `quatre-vingt-${FR_UNITS[n - 80]}`;
}

function frUnder1000(n: number): string {
  if (n < 100) return frUnder100(n);
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  let head: string;
  if (hundreds === 1) head = "cent";
  else head = `${FR_UNITS[hundreds]} cent${rest === 0 ? "s" : ""}`;
  if (rest === 0) return head;
  return `${head} ${frUnder100(rest)}`;
}

function frInteger(n: number): string {
  if (n === 0) return "zéro";
  const billions = Math.floor(n / 1_000_000_000);
  const millions = Math.floor((n % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const rest = n % 1_000;
  const parts: string[] = [];
  if (billions) {
    parts.push(billions === 1 ? "un milliard" : `${frUnder1000(billions)} milliards`);
  }
  if (millions) {
    parts.push(millions === 1 ? "un million" : `${frUnder1000(millions)} millions`);
  }
  if (thousands) {
    if (thousands === 1) parts.push("mille");
    else parts.push(`${frUnder1000(thousands)} mille`);
  }
  if (rest) parts.push(frUnder1000(rest));
  return parts.join(" ");
}

const EN_UNITS = [
  "zero", "one", "two", "three", "four", "five", "six", "seven", "eight",
  "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen",
  "sixteen", "seventeen", "eighteen", "nineteen",
];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function enUnder100(n: number): string {
  if (n < 20) return EN_UNITS[n];
  const t = Math.floor(n / 10);
  const u = n % 10;
  return u === 0 ? EN_TENS[t] : `${EN_TENS[t]}-${EN_UNITS[u]}`;
}

function enUnder1000(n: number): string {
  if (n < 100) return enUnder100(n);
  const h = Math.floor(n / 100);
  const r = n % 100;
  return r === 0 ? `${EN_UNITS[h]} hundred` : `${EN_UNITS[h]} hundred ${enUnder100(r)}`;
}

function enInteger(n: number): string {
  if (n === 0) return "zero";
  const b = Math.floor(n / 1_000_000_000);
  const m = Math.floor((n % 1_000_000_000) / 1_000_000);
  const k = Math.floor((n % 1_000_000) / 1_000);
  const r = n % 1_000;
  const parts: string[] = [];
  if (b) parts.push(`${enUnder1000(b)} billion`);
  if (m) parts.push(`${enUnder1000(m)} million`);
  if (k) parts.push(`${enUnder1000(k)} thousand`);
  if (r) parts.push(enUnder1000(r));
  return parts.join(" ");
}

export function amountInWords(
  amount: number,
  currency: Currency,
  lang: Lang = "fr"
): string {
  const cur = CURRENCIES.find((c) => c.value === currency)!;
  if (!isFinite(amount) || amount < 0) amount = 0;
  const rounded = Math.round(amount * 100) / 100;
  const integer = Math.floor(rounded);
  const cents = Math.round((rounded - integer) * 100);

  if (lang === "en") {
    const intWords = enInteger(integer);
    const intLabel = integer === 1 ? cur.wordSingularEn : cur.wordPluralEn;
    let result = `${intWords} ${intLabel}`;
    if (cents > 0) {
      const centWords = enInteger(cents);
      const centLabel = cents === 1 ? cur.centSingularEn : cur.centPluralEn;
      result += ` and ${centWords} ${centLabel}`;
    }
    return capitalize(result);
  }

  // French
  const intWords = frInteger(integer);
  const intLabel = integer <= 1 ? cur.wordSingular : cur.wordPlural;
  let result = `${intWords} ${intLabel}`;
  if (cents > 0) {
    const centWords = frInteger(cents);
    const centLabel = cents <= 1 ? cur.centSingular : cur.centPlural;
    result += ` et ${centWords} ${centLabel}`;
  }
  return capitalize(result);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
