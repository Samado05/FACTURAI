"use client";

import { useEffect, useState, useCallback } from "react";
import type {
  Client,
  EmitterSettings,
  InvoiceDocument,
  Lang,
} from "./types";

const KEYS = {
  settings: "facturai:settings",
  clients: "facturai:clients",
  documents: "facturai:documents",
  lang: "facturai:lang",
} as const;

function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent("facturai:storage", { detail: { key } }));
}

export const DEFAULT_SETTINGS: EmitterSettings = {
  nom: "",
  if: "",
  ice: "",
  rc: "",
  patente: "",
  cnss: "",
  formeJuridique: "",
  capital: "",
  adresse: "",
  ville: "",
  telephone: "",
  email: "",
  banque: "",
  compte: "",
  iban: "",
  logo: "",
};

function useStoredValue<T>(
  key: string,
  fallback: T
): [T, (next: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(fallback);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setValue(readJSON<T>(key, fallback));
    setHydrated(true);
    const onStorage = (e: Event) => {
      const detail = (e as CustomEvent).detail as { key?: string } | undefined;
      if (!detail || detail.key === key) {
        setValue(readJSON<T>(key, fallback));
      }
    };
    const onNative = (e: StorageEvent) => {
      if (e.key === key) setValue(readJSON<T>(key, fallback));
    };
    window.addEventListener("facturai:storage", onStorage);
    window.addEventListener("storage", onNative);
    return () => {
      window.removeEventListener("facturai:storage", onStorage);
      window.removeEventListener("storage", onNative);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved =
          typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        writeJSON(key, resolved);
        return resolved;
      });
    },
    [key]
  );

  return [value, update, hydrated];
}

export function useSettings() {
  return useStoredValue<EmitterSettings>(KEYS.settings, DEFAULT_SETTINGS);
}

export function useClients() {
  return useStoredValue<Client[]>(KEYS.clients, []);
}

export function useDocuments() {
  return useStoredValue<InvoiceDocument[]>(KEYS.documents, []);
}

export function useLang() {
  return useStoredValue<Lang>(KEYS.lang, "fr");
}

export function readSettings(): EmitterSettings {
  return readJSON<EmitterSettings>(KEYS.settings, DEFAULT_SETTINGS);
}

export function readClients(): Client[] {
  return readJSON<Client[]>(KEYS.clients, []);
}

export function readDocuments(): InvoiceDocument[] {
  return readJSON<InvoiceDocument[]>(KEYS.documents, []);
}

export function saveDocuments(docs: InvoiceDocument[]) {
  writeJSON(KEYS.documents, docs);
}

export function saveClients(clients: Client[]) {
  writeJSON(KEYS.clients, clients);
}

export function saveSettings(settings: EmitterSettings) {
  writeJSON(KEYS.settings, settings);
}
