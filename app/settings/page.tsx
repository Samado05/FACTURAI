"use client";

import { useState, useEffect, ChangeEvent } from "react";
import PageHeader from "@/components/PageHeader";
import { useSettings, DEFAULT_SETTINGS } from "@/lib/storage";
import type { EmitterSettings } from "@/lib/types";

export default function SettingsPage() {
  const [stored, setStored, hydrated] = useSettings();
  const [form, setForm] = useState<EmitterSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (hydrated) setForm(stored);
  }, [hydrated, stored]);

  const update = (k: keyof EmitterSettings, v: string) =>
    setForm((p) => ({ ...p, [k]: v }));

  const handleLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      alert("Le logo ne doit pas dépasser 1 Mo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((p) => ({ ...p, logo: String(reader.result) }));
    };
    reader.readAsDataURL(file);
  };

  const removeLogo = () => setForm((p) => ({ ...p, logo: "" }));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStored(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <>
      <PageHeader
        title="Paramètres"
        subtitle="Informations de votre société utilisées sur tous les documents."
      />

      <form onSubmit={handleSave} className="space-y-6">
        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Identité
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Nom / Société" required>
              <input
                className="input"
                value={form.nom}
                onChange={(e) => update("nom", e.target.value)}
                required
              />
            </Field>
            <Field label="Email">
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </Field>
            <Field label="Téléphone">
              <input
                className="input"
                value={form.telephone}
                onChange={(e) => update("telephone", e.target.value)}
              />
            </Field>
            <Field label="Adresse" full>
              <textarea
                className="input min-h-[80px]"
                value={form.adresse}
                onChange={(e) => update("adresse", e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Logo</h2>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
              {form.logo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={form.logo}
                  alt="logo"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs text-slate-400">Aucun logo</span>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <label className="btn-secondary cursor-pointer">
                Choisir un fichier
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogo}
                />
              </label>
              {form.logo && (
                <button
                  type="button"
                  className="btn-ghost text-red-600"
                  onClick={removeLogo}
                >
                  Supprimer le logo
                </button>
              )}
              <p className="text-xs text-slate-500">PNG ou JPG, max 1 Mo.</p>
            </div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Informations légales
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="IF">
              <input
                className="input"
                value={form.if}
                onChange={(e) => update("if", e.target.value)}
              />
            </Field>
            <Field label="RC">
              <input
                className="input"
                value={form.rc}
                onChange={(e) => update("rc", e.target.value)}
              />
            </Field>
            <Field label="Patente">
              <input
                className="input"
                value={form.patente}
                onChange={(e) => update("patente", e.target.value)}
              />
            </Field>
            <Field label="CNSS">
              <input
                className="input"
                value={form.cnss}
                onChange={(e) => update("cnss", e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Coordonnées bancaires
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Banque">
              <input
                className="input"
                value={form.banque}
                onChange={(e) => update("banque", e.target.value)}
              />
            </Field>
            <Field label="Compte N° (RIB)">
              <input
                className="input"
                value={form.compte}
                onChange={(e) => update("compte", e.target.value)}
              />
            </Field>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          {saved && (
            <span className="text-sm font-medium text-green-600">
              ✓ Paramètres enregistrés
            </span>
          )}
          <button type="submit" className="btn-primary">
            Enregistrer
          </button>
        </div>
      </form>
    </>
  );
}

function Field({
  label,
  required,
  full,
  children,
}: {
  label: string;
  required?: boolean;
  full?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="label">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}
