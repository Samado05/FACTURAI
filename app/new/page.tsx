"use client";

import PageHeader from "@/components/PageHeader";
import DocumentForm from "@/components/DocumentForm";
import { useLang } from "@/lib/storage";
import { t } from "@/lib/i18n";

export default function NewDocumentPage() {
  const [lang] = useLang();
  return (
    <>
      <PageHeader
        title={t(lang, "doc_new_title")}
        subtitle={t(lang, "doc_new_subtitle")}
      />
      <DocumentForm />
    </>
  );
}
