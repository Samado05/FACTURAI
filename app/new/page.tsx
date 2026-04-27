"use client";

import PageHeader from "@/components/PageHeader";
import DocumentForm from "@/components/DocumentForm";

export default function NewDocumentPage() {
  return (
    <>
      <PageHeader
        title="Nouveau document"
        subtitle="Créer une facture, un devis, un bon de livraison ou un bon de commande."
      />
      <DocumentForm />
    </>
  );
}
