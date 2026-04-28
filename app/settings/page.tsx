"use client";

import { useState, useEffect, ChangeEvent } from "react";
import PageHeader from "@/components/PageHeader";
import { useLang, useSettings, DEFAULT_SETTINGS } from "@/lib/storage";
import type { EmitterSettings } from "@/lib/types";
import { t } from "@/lib/i18n";

export default function SettingsPage() {
  const [lang] = useLang();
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
      alert(lang === "en" ? "Logo must be under 1 MB." : "Le logo ne doit pas dépasser 1 Mo.");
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
        title={t(lang, "nav_settings")}
        subtitle={t(lang, "settings_subtitle")}
      />

      <form onSubmit={handleSave} className="space-y-6">
        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            {t(lang, "settings_identity")}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t(lang, "field_name")} required>
              <input
                className="input"
                value={form.nom}
                onChange={(e) => update("nom", e.target.value)}
                required
              />
            </Field>
            <Field label={t(lang, "field_email")}>
              <input
                className="input"
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_phone")}>
              <input
                className="input"
                value={form.telephone}
                onChange={(e) => update("telephone", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_city")}>
              <input
                className="input"
                value={form.ville}
                onChange={(e) => update("ville", e.target.value)}
                placeholder="Casablanca"
              />
            </Field>
            <Field label={t(lang, "field_address")} full>
              <textarea
                className="input min-h-[80px]"
                value={form.adresse}
                onChange={(e) => update("adresse", e.target.value)}
              />
            </Field>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            {t(lang, "settings_logo")}
          </h2>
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
                <span className="text-xs text-slate-400">{t(lang, "settings_no_logo")}</span>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <label className="btn-secondary cursor-pointer">
                {t(lang, "settings_choose_file")}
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
                  {t(lang, "settings_logo_remove")}
                </button>
              )}
              <p className="text-xs text-slate-500">{t(lang, "settings_logo_hint")}</p>
            </div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            {t(lang, "settings_legal")}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t(lang, "field_if")}>
              <input
                className="input"
                value={form.if}
                onChange={(e) => update("if", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_ice")}>
              <input
                className="input"
                value={form.ice}
                onChange={(e) => update("ice", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_rc")}>
              <input
                className="input"
                value={form.rc}
                onChange={(e) => update("rc", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_patente")}>
              <input
                className="input"
                value={form.patente}
                onChange={(e) => update("patente", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_cnss")}>
              <input
                className="input"
                value={form.cnss}
                onChange={(e) => update("cnss", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_legal_form")}>
              <input
                className="input"
                value={form.formeJuridique}
                onChange={(e) => update("formeJuridique", e.target.value)}
                placeholder="SARL, SA, SAS..."
              />
            </Field>
            <Field label={t(lang, "field_capital")}>
              <input
                className="input"
                value={form.capital}
                onChange={(e) => update("capital", e.target.value)}
                placeholder="100 000 MAD"
              />
            </Field>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            {t(lang, "settings_bank")}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t(lang, "field_bank")}>
              <input
                className="input"
                value={form.banque}
                onChange={(e) => update("banque", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_account")}>
              <input
                className="input"
                value={form.compte}
                onChange={(e) => update("compte", e.target.value)}
              />
            </Field>
            <Field label={t(lang, "field_iban")} full>
              <input
                className="input"
                value={form.iban}
                onChange={(e) => update("iban", e.target.value)}
                placeholder="MA64 ..."
              />
            </Field>
          </div>
        </section>

        <div className="flex items-center justify-end gap-3">
          {saved && (
            <span className="text-sm font-medium text-green-600">
              {t(lang, "settings_saved")}
            </span>
          )}
          <button type="submit" className="btn-primary">
            {t(lang, "btn_save")}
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
    <div className={full ? "sm:col-span-2 lg:col-span-3" : ""}>
      <label className="label">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}
