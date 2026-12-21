import { useSyncExternalStore } from "react";
import { clearCache } from "./cache";
import { tr } from "./tr";

// Texts of the app in the signed-in member's language. French is the source:
// every text is written in French in the code, wrapped in t(), and tr.ts maps it
// to Turkish. A text missing from tr.ts is a TypeScript error, so none is forgotten.
// Adding a language: a new file like tr.ts typed `Record<TextKey, string>`, one entry
// in DICTIONARIES and LANGUAGES, and its locale in LOCALES.

export type Language = "fr" | "tr";

/** A French text of the app (a key of tr.ts). */
export type TextKey = keyof typeof tr;

export type TextParams = Record<string, string | number>;

const DICTIONARIES: Record<Exclude<Language, "fr">, Record<TextKey, string>> = { tr };

const LOCALES: Record<Language, string> = { fr: "fr-FR", tr: "tr-TR" };

/** Choices on the Réglages screen, each written in its own language. */
export const LANGUAGES: readonly { value: Language; label: string }[] = [
  { value: "fr", label: "Français" },
  { value: "tr", label: "Türkçe" },
];

export const DEFAULT_LANGUAGE: Language = "fr";

/** Remembered on the phone too, so the app opens in the right language before the session is read. */
const STORAGE_KEY = "maya-language";

export function isLanguage(value: unknown): value is Language {
  return value === "fr" || value === "tr";
}

function readStoredLanguage(): Language {
  try {
    const value = globalThis.localStorage?.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

let current: Language = readStoredLanguage();
if (typeof document !== "undefined") document.documentElement.lang = current;
const listeners = new Set<() => void>();

export function getLanguage(): Language {
  return current;
}

/** Switches every text of the app; screens re-render through useLanguage(). */
export function setLanguage(language: Language): void {
  if (language === current) return;
  current = language;
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, language);
  } catch {
    // Private mode or storage full: the account still remembers the language.
  }
  if (typeof document !== "undefined") document.documentElement.lang = language;
  formatters.clear();
  // Kept data holds texts built in the old language (food names): load it again.
  clearCache();
  listeners.forEach((listener) => listener());
}

/** The language saved in the account's metadata, or null if none was chosen yet. */
export function readLanguage(metadata: Record<string, unknown> | undefined): Language | null {
  const value = metadata?.language;
  return isLanguage(value) ? value : null;
}

/**
 * The text in the current language. `{name}` placeholders are replaced by `params`:
 * t("Acheté par {name}", { name: "Selin" }).
 */
export function t(key: TextKey, params?: TextParams): string {
  const text = current === "fr" ? key : DICTIONARIES[current][key];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (placeholder: string, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

/**
 * Fixed texts by name, read in the current language each time:
 * MESSAGES = translated({ saveFailed: "Impossible d'enregistrer. Réessaie." }),
 * then MESSAGES.saveFailed is French or Turkish depending on the language at that moment.
 */
export function translated<T extends Record<string, TextKey>>(texts: T): { readonly [K in keyof T]: string } {
  const result = {} as { [K in keyof T]: string };
  for (const name of Object.keys(texts) as (keyof T)[]) {
    Object.defineProperty(result, name, { get: () => t(texts[name]), enumerable: true });
  }
  return result;
}

/** "fr-FR" or "tr-TR", for dates, numbers and sorting. */
export function currentLocale(): string {
  return LOCALES[current];
}

// Intl formatters are slow to create: one per locale and options, rebuilt on a language change.
const formatters = new Map<string, Intl.DateTimeFormat | Intl.NumberFormat>();

/** A date in the current language: formatDate(date, { day: "numeric", month: "long" }) → "21 décembre". */
export function formatDate(date: Date, options: Intl.DateTimeFormatOptions): string {
  const key = `date:${JSON.stringify(options)}`;
  let format = formatters.get(key) as Intl.DateTimeFormat | undefined;
  if (!format) {
    format = new Intl.DateTimeFormat(currentLocale(), options);
    formatters.set(key, format);
  }
  return format.format(date);
}

/** A number in the current language: formatNumber(4.3, { maximumFractionDigits: 1 }) → "4,3". */
export function formatNumber(value: number, options: Intl.NumberFormatOptions): string {
  const key = `number:${JSON.stringify(options)}`;
  let format = formatters.get(key) as Intl.NumberFormat | undefined;
  if (!format) {
    format = new Intl.NumberFormat(currentLocale(), options);
    formatters.set(key, format);
  }
  return format.format(value);
}

/**
 * Adds "!" or "?" at the end. French puts a non-breaking space before it, so it never
 * wraps alone onto a new line ("Bonsoir Selin !"); Turkish puts none ("İyi akşamlar Selin!").
 */
export function punctuate(text: string, mark: "!" | "?"): string {
  return current === "fr" ? `${text}\u00a0${mark}` : `${text}${mark}`;
}

/**
 * A name as the owner of something: "Maya" in French ("Fiche de Maya"), with the
 * Turkish genitive ending otherwise ("Maya'nın bilgileri", "Selin'in", "Pamuk'un").
 */
export function ownerName(name: string): string {
  if (current !== "tr") return name;
  const vowels = [...lowerCase(name)].filter((letter) => "aeıioöuü".includes(letter));
  const last = vowels.at(-1) ?? "e";
  const vowel = "aı".includes(last) ? "ı" : "ei".includes(last) ? "i" : "ou".includes(last) ? "u" : "ü";
  const endsWithVowel = "aeıioöuü".includes(lowerCase(name).at(-1) ?? "");
  return `${name}'${endsWithVowel ? "n" : ""}${vowel}n`;
}

/** First letter in capitals, the right way for the language (Turkish i → İ). */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase(currentLocale()) + text.slice(1);
}

/** Lower case, the right way for the language (Turkish I → ı). */
export function lowerCase(text: string): string {
  return text.toLocaleLowerCase(currentLocale());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current language; the component re-renders when it changes. */
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage);
}
