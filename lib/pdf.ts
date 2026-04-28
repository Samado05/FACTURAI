"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import type {
  EmitterSettings,
  InvoiceDocument,
  Lang,
} from "./types";
import { CURRENCIES, PAYMENT_TERMS, REGLEMENT_TYPES } from "./types";
import {
  computeItem,
  currencySymbol,
  documentTypeLabel,
  formatDate,
  formatMoney,
} from "./utils";
import { amountInWords } from "./numberToWords";

const BRAND = [22, 101, 230] as const;
const TEXT = [15, 23, 42] as const;
const MUTED = [100, 116, 139] as const;
const SOFT = [248, 250, 252] as const;
const BORDER = [226, 232, 240] as const;

export async function exportDocumentPDF(
  doc: InvoiceDocument,
  emitter: EmitterSettings,
  lang: Lang = "fr"
) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const usable = pageW - margin * 2;
  const symbol = currencySymbol(doc.currency);

  // Pre-generate QR code for the document
  const qrPayload = JSON.stringify({
    n: doc.numero,
    t: doc.totals.totalTTC,
    c: doc.currency,
    d: doc.dateEmission,
  });
  let qrDataUrl = "";
  try {
    qrDataUrl = await QRCode.toDataURL(qrPayload, {
      margin: 0,
      width: 256,
      color: { dark: "#0f172a", light: "#ffffff" },
    });
  } catch {
    // ignore QR errors
  }

  // ============ HEADER (split: left = emitter, right = client) ============
  const headerY = margin;
  const colGap = 6;
  const colW = (usable - colGap) / 2;
  const headerH = 42;

  // Emitter block (LEFT) ----------------------------------------------------
  pdf.setFillColor(...SOFT);
  pdf.setDrawColor(...BORDER);
  pdf.roundedRect(margin, headerY, colW, headerH, 2, 2, "FD");

  let logoOffset = 0;
  if (emitter.logo) {
    try {
      const fmt = detectImageFormat(emitter.logo);
      pdf.addImage(emitter.logo, fmt, margin + 4, headerY + 4, 22, 16, undefined, "FAST");
      logoOffset = 26;
    } catch {
      // ignore
    }
  }

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.setTextColor(...TEXT);
  pdf.text(emitter.nom || (lang === "en" ? "Company" : "Société"), margin + 4 + logoOffset, headerY + 8);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(...MUTED);
  let y = headerY + 13;
  const left = margin + 4 + logoOffset;
  const innerW = colW - 8 - logoOffset;

  if (emitter.adresse) {
    const addrLines = pdf.splitTextToSize(emitter.adresse, innerW);
    pdf.text(addrLines, left, y);
    y += 3.6 * (Array.isArray(addrLines) ? addrLines.length : 1);
  }
  if (emitter.ville) {
    pdf.text(emitter.ville, left, y);
    y += 3.6;
  }
  if (emitter.telephone) {
    pdf.text(`${lang === "en" ? "Tel" : "Tél"}: ${emitter.telephone}`, left, y);
    y += 3.6;
  }
  if (emitter.email) {
    pdf.text(`Email: ${emitter.email}`, left, y);
    y += 3.6;
  }

  // Client block (RIGHT) ----------------------------------------------------
  const rx = margin + colW + colGap;
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(...BORDER);
  pdf.roundedRect(rx, headerY, colW, headerH, 2, 2, "FD");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...BRAND);
  pdf.text((lang === "en" ? "BILL TO" : "CLIENT").toUpperCase(), rx + 4, headerY + 6);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...TEXT);
  pdf.text(doc.client.nom || "—", rx + 4, headerY + 12);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(...MUTED);
  let cy = headerY + 17;
  const cinnerW = colW - 8;
  if (doc.client.adresse) {
    const addrLines = pdf.splitTextToSize(doc.client.adresse, cinnerW);
    pdf.text(addrLines, rx + 4, cy);
    cy += 3.6 * (Array.isArray(addrLines) ? addrLines.length : 1);
  }
  if (doc.client.telephone) {
    pdf.text(`${lang === "en" ? "Tel" : "Tél"}: ${doc.client.telephone}`, rx + 4, cy);
    cy += 3.6;
  }
  if (doc.client.email) {
    pdf.text(`Email: ${doc.client.email}`, rx + 4, cy);
    cy += 3.6;
  }
  // Client ICE + IF (right-aligned to balance)
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.5);
  pdf.setTextColor(...TEXT);
  let rry = headerY + 17;
  const rEdge = rx + colW - 4;
  if (doc.client.ice) {
    pdf.text(`ICE: ${doc.client.ice}`, rEdge, rry, { align: "right" });
    rry += 4;
  }
  if (doc.client.if) {
    pdf.text(`IF: ${doc.client.if}`, rEdge, rry, { align: "right" });
  }

  // ============ CENTER BANNER (Document title) ============
  let cursorY = headerY + headerH + 6;
  const bannerH = 14;
  pdf.setFillColor(...BRAND);
  pdf.roundedRect(margin, cursorY, usable, bannerH, 2, 2, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(15);
  pdf.setTextColor(255, 255, 255);
  pdf.text(
    documentTypeLabel(doc.type, lang).toUpperCase(),
    margin + 5,
    cursorY + 9
  );
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  const meta: string[] = [];
  meta.push(`N° ${doc.numero}`);
  meta.push(
    `${lang === "en" ? "Date" : "Date"}: ${formatDate(doc.dateEmission, lang)}`
  );
  if (doc.ville) meta.push(doc.ville);
  pdf.text(meta.join("   •   "), margin + usable - 5, cursorY + 9, {
    align: "right",
  });

  cursorY += bannerH + 6;

  // Reference / objet line
  if (doc.reference) {
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(9.5);
    pdf.setTextColor(...MUTED);
    pdf.text(
      `${lang === "en" ? "Reference" : "Référence"}: ${doc.reference}`,
      margin,
      cursorY
    );
    cursorY += 5;
  }

  // ============ ITEMS TABLE ============
  const tableData = doc.items.map((it) => {
    const c = computeItem(it);
    return [
      it.reference || "—",
      it.description || "—",
      formatMoney(it.prixUnitaire),
      formatMoney(it.quantite),
      `${formatMoney(it.tva)}%`,
      formatMoney(c.totalHT),
    ];
  });

  autoTable(pdf, {
    startY: cursorY,
    head: [
      [
        lang === "en" ? "Reference" : "Référence",
        lang === "en" ? "Designation" : "Désignation",
        `${lang === "en" ? "Unit price" : "Prix Unit. HT"}`,
        lang === "en" ? "Qty" : "Qté",
        "TVA %",
        lang === "en" ? "Amount excl. VAT" : "Montant HT",
      ],
    ],
    body: tableData,
    margin: { left: margin, right: margin, bottom: 32 },
    styles: {
      font: "helvetica",
      fontSize: 8.8,
      cellPadding: 2.5,
      lineColor: [...BORDER] as unknown as [number, number, number],
      lineWidth: 0.1,
      textColor: [...TEXT] as unknown as [number, number, number],
    },
    headStyles: {
      fillColor: [...BRAND] as unknown as [number, number, number],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
    },
    alternateRowStyles: {
      fillColor: [...SOFT] as unknown as [number, number, number],
    },
    columnStyles: {
      0: { cellWidth: 26, halign: "left" },
      1: { cellWidth: "auto" },
      2: { cellWidth: 26, halign: "right" },
      3: { cellWidth: 16, halign: "right" },
      4: { cellWidth: 16, halign: "center" },
      5: { cellWidth: 30, halign: "right" },
    },
    didDrawPage: () => drawFooter(pdf, doc, emitter, lang),
  });

  // @ts-expect-error autoTable adds lastAutoTable to jspdf
  let afterY: number = pdf.lastAutoTable?.finalY ?? cursorY;
  afterY += 6;

  const ensureSpace = (needed: number) => {
    if (afterY + needed > pageH - 32) {
      pdf.addPage();
      drawFooter(pdf, doc, emitter, lang);
      afterY = margin;
    }
  };

  // ============ BOTTOM ROW: left box + totals right ============
  ensureSpace(46);
  const boxH = 42;
  const rightW = 80;
  const leftW = usable - rightW - 6;

  // Bottom LEFT BOX: Échéance, Règlement, Banque, Compte N°
  pdf.setFillColor(...SOFT);
  pdf.setDrawColor(...BORDER);
  pdf.roundedRect(margin, afterY, leftW, boxH, 2, 2, "FD");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8.5);
  pdf.setTextColor(...BRAND);
  pdf.text(
    (lang === "en" ? "PAYMENT" : "RÈGLEMENT").toUpperCase(),
    margin + 4,
    afterY + 5
  );

  pdf.setTextColor(...TEXT);
  pdf.setFontSize(9);
  let by = afterY + 11;
  const bx = margin + 4;

  const condLabel =
    PAYMENT_TERMS.find((p) => p.value === doc.client.conditionsPaiement);
  const condText = condLabel
    ? lang === "en"
      ? condLabel.labelEn
      : condLabel.label
    : "—";
  const reglementDef = REGLEMENT_TYPES.find((r) => r.value === doc.client.reglement);
  const reglementText = reglementDef
    ? lang === "en"
      ? reglementDef.labelEn
      : reglementDef.label
    : doc.client.reglement || "—";

  const rows: [string, string][] = [
    [lang === "en" ? "Due date" : "Échéance", doc.dateEcheance ? formatDate(doc.dateEcheance, lang) : "—"],
    [lang === "en" ? "Terms" : "Conditions", condText],
    [lang === "en" ? "Method" : "Règlement", reglementText],
    [lang === "en" ? "Bank" : "Banque", doc.legal.banque || emitter.banque || "—"],
    [lang === "en" ? "Account" : "Compte N°", doc.legal.compte || emitter.compte || "—"],
  ];
  if (doc.legal.iban || emitter.iban) {
    rows.push(["IBAN", doc.legal.iban || emitter.iban || "—"]);
  }

  pdf.setFontSize(8.5);
  rows.forEach(([k, v]) => {
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...MUTED);
    pdf.text(`${k}:`, bx, by);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(...TEXT);
    const wrapped = pdf.splitTextToSize(v, leftW - 32);
    pdf.text(wrapped, bx + 28, by);
    by += 4.8 * (Array.isArray(wrapped) ? wrapped.length : 1);
  });

  // Bottom RIGHT: Totals
  const tx = margin + leftW + 6;
  pdf.setDrawColor(...BORDER);
  pdf.setFillColor(255, 255, 255);
  pdf.roundedRect(tx, afterY, rightW, boxH, 2, 2, "FD");

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(...TEXT);
  pdf.text(lang === "en" ? "Subtotal (excl. VAT)" : "Sous-total HT", tx + 4, afterY + 7);
  pdf.text(
    `${formatMoney(doc.totals.sousTotalHT)} ${symbol}`,
    tx + rightW - 4,
    afterY + 7,
    { align: "right" }
  );
  pdf.text(lang === "en" ? "Total VAT" : "Total TVA", tx + 4, afterY + 14);
  pdf.text(
    `${formatMoney(doc.totals.totalTVA)} ${symbol}`,
    tx + rightW - 4,
    afterY + 14,
    { align: "right" }
  );

  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.2);
  pdf.line(tx + 4, afterY + 17, tx + rightW - 4, afterY + 17);

  pdf.setFillColor(...BRAND);
  pdf.rect(tx, afterY + 22, rightW, 14, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text(
    `${lang === "en" ? "Total" : "Total TTC"} (${doc.currency})`,
    tx + 4,
    afterY + 30
  );
  pdf.text(formatMoney(doc.totals.totalTTC), tx + rightW - 4, afterY + 30, {
    align: "right",
  });

  afterY += boxH + 6;

  // ============ AMOUNT IN WORDS + QR CODE ============
  ensureSpace(28);
  const wordsBoxH = 22;
  const qrSize = wordsBoxH;
  const wordsBoxW = usable - qrSize - 4;

  pdf.setDrawColor(...BORDER);
  pdf.setFillColor(...SOFT);
  pdf.roundedRect(margin, afterY, wordsBoxW, wordsBoxH, 2, 2, "FD");

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...BRAND);
  pdf.text(
    (lang === "en" ? "AMOUNT IN WORDS" : "ARRÊTÉ EN LETTRES").toUpperCase(),
    margin + 4,
    afterY + 5
  );
  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(9.5);
  pdf.setTextColor(...TEXT);
  const words = amountInWords(doc.totals.totalTTC, doc.currency, lang);
  const wrapped = pdf.splitTextToSize(words, wordsBoxW - 8);
  pdf.text(wrapped, margin + 4, afterY + 11);

  // QR code
  if (qrDataUrl) {
    try {
      pdf.addImage(
        qrDataUrl,
        "PNG",
        margin + wordsBoxW + 4,
        afterY,
        qrSize,
        qrSize,
        undefined,
        "FAST"
      );
    } catch {
      // ignore
    }
  }

  afterY += wordsBoxH + 6;

  // ============ NOTES ============
  if (doc.notes && doc.notes.trim()) {
    ensureSpace(20);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...BRAND);
    pdf.text(lang === "en" ? "NOTES" : "NOTES", margin, afterY);
    afterY += 4;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...TEXT);
    const noteLines = pdf.splitTextToSize(doc.notes, usable);
    pdf.text(noteLines, margin, afterY);
    afterY += 4 * noteLines.length + 2;
  }

  // Footer on all pages with page numbers
  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    drawFooter(pdf, doc, emitter, lang, i, total);
  }

  pdf.save(`${doc.numero}.pdf`);
}

function detectImageFormat(dataUrl: string): "PNG" | "JPEG" {
  if (dataUrl.startsWith("data:image/jpeg") || dataUrl.startsWith("data:image/jpg"))
    return "JPEG";
  return "PNG";
}

function drawFooter(
  pdf: jsPDF,
  doc: InvoiceDocument,
  emitter: EmitterSettings,
  lang: Lang,
  page?: number,
  totalPages?: number
) {
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const y = pageH - 18;

  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(margin, y, pageW - margin, y);

  const legal = doc.legal;
  const labelRC = lang === "en" ? "RC" : "RC";
  const labelPatente = lang === "en" ? "Business Tax" : "Patente";
  const labelIF = "IF";
  const labelICE = "ICE";
  const labelCNSS = "CNSS";
  const labelForme = lang === "en" ? "Form" : "Forme";
  const labelCapital = lang === "en" ? "Capital" : "Capital";

  const items: string[] = [];
  const v = (a?: string, b?: string) => a || b || "—";
  items.push(`${labelRC}: ${v(legal.rc, emitter.rc)}`);
  items.push(`${labelPatente}: ${v(legal.patente, emitter.patente)}`);
  items.push(`${labelIF}: ${v(legal.if, emitter.if)}`);
  items.push(`${labelICE}: ${v(legal.ice, emitter.ice)}`);
  items.push(`${labelCNSS}: ${v(legal.cnss, emitter.cnss)}`);
  if (legal.formeJuridique || emitter.formeJuridique)
    items.push(`${labelForme}: ${v(legal.formeJuridique, emitter.formeJuridique)}`);
  if (legal.capital || emitter.capital)
    items.push(`${labelCapital}: ${v(legal.capital, emitter.capital)}`);

  const text = items.join("  |  ");

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.2);
  pdf.setTextColor(...MUTED);
  const lines = pdf.splitTextToSize(text, pageW - margin * 2);
  pdf.text(lines, pageW / 2, y + 4, { align: "center" });

  if (page && totalPages) {
    pdf.setFontSize(7);
    pdf.text(
      `${lang === "en" ? "Page" : "Page"} ${page} / ${totalPages}`,
      pageW - margin,
      pageH - 6,
      { align: "right" }
    );
  }
}
