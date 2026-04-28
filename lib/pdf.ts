"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import type {
  DocumentType,
  EmitterSettings,
  InvoiceDocument,
  Lang,
} from "./types";
import { CURRENCIES, PAYMENT_TERMS, REGLEMENT_TYPES } from "./types";
import {
  computeItem,
  documentTypeLabel,
  formatDate,
  formatMoney,
  formatTva,
} from "./utils";
import { amountInWords } from "./numberToWords";

const BRAND = [22, 101, 230] as const;
const TEXT = [15, 23, 42] as const;
const MUTED = [100, 116, 139] as const;
const SOFT = [248, 250, 252] as const;
const BORDER = [203, 213, 225] as const;

const MARGIN = 14;
const PAGE_W = 210;
const PAGE_H = 297;
const USABLE_W = PAGE_W - MARGIN * 2;
const FOOTER_RESERVED = 22;

export async function exportDocumentPDF(
  doc: InvoiceDocument,
  emitter: EmitterSettings,
  lang: Lang = "fr"
) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });

  const cur = CURRENCIES.find((c) => c.value === doc.currency);
  const currencyWord =
    (lang === "en"
      ? cur?.wordPluralEn
      : cur?.wordPlural) ?? doc.currency;

  // Pre-generate QR for the document
  let qrDataUrl = "";
  try {
    qrDataUrl = await QRCode.toDataURL(
      JSON.stringify({
        n: doc.numero,
        t: doc.totals.totalTTC,
        c: doc.currency,
        d: doc.dateEmission,
      }),
      {
        margin: 0,
        width: 256,
        color: { dark: "#0f172a", light: "#ffffff" },
      }
    );
  } catch {
    // ignore
  }

  // ============ TOP HEADER ============
  const headerTop = MARGIN;
  let leftBottom = headerTop;
  let rightBottom = headerTop;

  // --- LEFT: logo + company info ---
  let logoBottom = headerTop;
  if (emitter.logo) {
    try {
      const props = pdf.getImageProperties(emitter.logo);
      const maxW = 60;
      const maxH = 40;
      const ratio = props.width / props.height;
      let w = maxW;
      let h = w / ratio;
      if (h > maxH) {
        h = maxH;
        w = h * ratio;
      }
      const fmt = detectImageFormat(emitter.logo);
      pdf.addImage(emitter.logo, fmt, MARGIN, headerTop, w, h, undefined, "FAST");
      logoBottom = headerTop + h;
    } catch {
      // ignore
    }
  }

  let ly = logoBottom + (emitter.logo ? 5 : 0);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(14);
  pdf.setTextColor(...TEXT);
  const companyName = emitter.nom || (lang === "en" ? "Company" : "Société");
  pdf.text(companyName, MARGIN, ly + 5);
  ly += 5;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  const leftMaxW = USABLE_W / 2 - 4;

  if (emitter.adresse) {
    const addrLines = pdf.splitTextToSize(emitter.adresse, leftMaxW);
    pdf.text(addrLines, MARGIN, ly + 5);
    ly += 4 * (Array.isArray(addrLines) ? addrLines.length : 1);
  }
  if (emitter.ville) {
    pdf.text(emitter.ville, MARGIN, ly + 5);
    ly += 4;
  }
  if (emitter.telephone) {
    pdf.text(`${lang === "en" ? "Tel" : "Tél"} : ${emitter.telephone}`, MARGIN, ly + 5);
    ly += 4;
  }
  if (emitter.email) {
    pdf.text(`Email : ${emitter.email}`, MARGIN, ly + 5);
    ly += 4;
  }
  leftBottom = ly + 2;

  // --- RIGHT: client (right-aligned) ---
  const rEdge = PAGE_W - MARGIN;
  const rightMaxW = USABLE_W / 2 - 4;
  let ry = headerTop + 4;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text(lang === "en" ? "BILL TO" : "CLIENT", rEdge, ry, { align: "right" });
  ry += 5;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...TEXT);
  pdf.text(doc.client.nom || "—", rEdge, ry, { align: "right" });
  ry += 5;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);

  if (doc.client.adresse) {
    const lines = pdf.splitTextToSize(doc.client.adresse, rightMaxW);
    const arr = Array.isArray(lines) ? lines : [lines];
    arr.forEach((ln) => {
      pdf.text(ln, rEdge, ry, { align: "right" });
      ry += 4;
    });
  }
  if (doc.client.telephone) {
    pdf.text(`${lang === "en" ? "Tel" : "Tél"} : ${doc.client.telephone}`, rEdge, ry, {
      align: "right",
    });
    ry += 4;
  }
  if (doc.client.email) {
    pdf.text(`Email : ${doc.client.email}`, rEdge, ry, { align: "right" });
    ry += 4;
  }

  // ICE + IF on same line
  const idParts: string[] = [];
  if (doc.client.ice) idParts.push(`ICE : ${doc.client.ice}`);
  if (doc.client.if) idParts.push(`IF : ${doc.client.if}`);
  if (idParts.length) {
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...TEXT);
    pdf.text(idParts.join("    "), rEdge, ry, { align: "right" });
    ry += 4;
  }
  rightBottom = ry + 2;

  let cursorY = Math.max(leftBottom, rightBottom) + 2;

  // Separator
  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(MARGIN, cursorY, PAGE_W - MARGIN, cursorY);
  cursorY += 8;

  // ============ DOCUMENT TITLE BLOCK (CENTERED) ============
  const center = PAGE_W / 2;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.setTextColor(...BRAND);
  pdf.text(
    documentTypeLabel(doc.type, lang).toUpperCase(),
    center,
    cursorY,
    { align: "center" }
  );
  cursorY += 7;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...TEXT);
  pdf.text(`N° ${doc.numero}`, center, cursorY, { align: "center" });
  cursorY += 5;

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  const dateLabel = lang === "en" ? "Issue date" : "Date d'émission";
  let dateLine = `${dateLabel} : ${formatDate(doc.dateEmission, lang)}`;
  if (doc.ville) dateLine += `   —   ${doc.ville}`;
  pdf.text(dateLine, center, cursorY, { align: "center" });
  cursorY += 4.5;

  if (doc.reference) {
    pdf.setFont("helvetica", "italic");
    pdf.text(
      `${lang === "en" ? "Reference" : "Référence"} : ${doc.reference}`,
      center,
      cursorY,
      { align: "center" }
    );
    cursorY += 4.5;
  }

  cursorY += 4;

  // ============ ITEMS TABLE ============
  const tableData = doc.items.map((it, idx) => {
    const c = computeItem(it);
    const desc = it.reference
      ? `${it.description}\n${
          lang === "en" ? "Ref." : "Réf."
        } ${it.reference}`
      : it.description;
    return [
      String(idx + 1),
      desc || "—",
      formatMoney(it.quantite, decimalsForQty(it.quantite)),
      formatMoney(it.prixUnitaire),
      formatTva(it.tva),
      formatMoney(c.totalHT),
    ];
  });

  autoTable(pdf, {
    startY: cursorY,
    head: [
      [
        "#",
        lang === "en" ? "Description" : "Description",
        lang === "en" ? "Qty" : "Qté",
        lang === "en" ? "Unit price" : "P.U. HT",
        "TVA",
        lang === "en" ? "Total" : "Total HT",
      ],
    ],
    body: tableData,
    margin: { left: MARGIN, right: MARGIN, bottom: FOOTER_RESERVED + 8 },
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 2.6,
      lineColor: [...BORDER] as unknown as [number, number, number],
      lineWidth: 0.1,
      textColor: [...TEXT] as unknown as [number, number, number],
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [...BRAND] as unknown as [number, number, number],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 9,
      halign: "center",
    },
    alternateRowStyles: {
      fillColor: [...SOFT] as unknown as [number, number, number],
    },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: "auto", halign: "left" },
      2: { cellWidth: 18, halign: "right" },
      3: { cellWidth: 28, halign: "right" },
      4: { cellWidth: 16, halign: "right" },
      5: { cellWidth: 32, halign: "right" },
    },
    didDrawPage: () =>
      drawFooter(pdf, doc, emitter, lang, undefined, undefined),
  });

  // @ts-expect-error autoTable adds lastAutoTable to jspdf
  let afterY: number = pdf.lastAutoTable?.finalY ?? cursorY;
  afterY += 6;

  const ensureSpace = (needed: number) => {
    if (afterY + needed > PAGE_H - FOOTER_RESERVED - 4) {
      pdf.addPage();
      afterY = MARGIN;
    }
  };

  // ============ TWO-COLUMN: LEFT BOX + TOTALS RIGHT ============
  ensureSpace(50);
  const totalsW = 80;
  const boxGap = 6;
  const leftBoxW = USABLE_W - totalsW - boxGap;
  const blockTop = afterY;

  // ---- LEFT bordered box: Échéance / Règlement / Banque / Compte ----
  const leftRows: [string, string][] = [];
  const echLabel = lang === "en" ? "Due date" : "Échéance";
  const regLabel = lang === "en" ? "Payment" : "Règlement";
  const bankLabel = lang === "en" ? "Bank" : "Banque";
  const accountLabel = lang === "en" ? "Account No." : "Compte N°";

  leftRows.push([
    echLabel,
    doc.dateEcheance ? formatDate(doc.dateEcheance, lang) : "—",
  ]);
  const reglementDef = REGLEMENT_TYPES.find((r) => r.value === doc.client.reglement);
  const reglementText = reglementDef
    ? lang === "en"
      ? reglementDef.labelEn
      : reglementDef.label
    : doc.client.reglement
      ? doc.client.reglement
      : "—";
  leftRows.push([regLabel, reglementText]);
  leftRows.push([
    bankLabel,
    doc.legal.banque || emitter.banque || "—",
  ]);
  leftRows.push([
    accountLabel,
    doc.legal.compte || emitter.compte || "—",
  ]);
  if (doc.legal.iban || emitter.iban) {
    leftRows.push(["IBAN", doc.legal.iban || emitter.iban || "—"]);
  }

  // Compute box height
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  const labelColW = 28;
  const valueColW = leftBoxW - labelColW - 8;
  let measuredH = 6;
  const wrapped: { label: string; value: string[] }[] = leftRows.map(
    ([k, v]) => {
      const lines = pdf.splitTextToSize(v, valueColW);
      const arr = Array.isArray(lines) ? lines : [lines];
      measuredH += 4.6 * arr.length;
      return { label: k, value: arr };
    }
  );
  const leftBoxH = Math.max(measuredH, 38);

  pdf.setDrawColor(...BORDER);
  pdf.setFillColor(...SOFT);
  pdf.roundedRect(MARGIN, blockTop, leftBoxW, leftBoxH, 2, 2, "FD");

  let ly2 = blockTop + 6;
  wrapped.forEach((row) => {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8.5);
    pdf.setTextColor(...MUTED);
    pdf.text(`${row.label} :`, MARGIN + 4, ly2);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...TEXT);
    pdf.text(row.value, MARGIN + 4 + labelColW, ly2);
    ly2 += 4.6 * row.value.length;
  });

  // ---- RIGHT totals block ----
  const tx = MARGIN + leftBoxW + boxGap;
  // No outer border for totals — clean numeric column
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9.5);
  pdf.setTextColor(...TEXT);

  const labelX = tx + 4;
  const valueX = tx + totalsW - 4;
  let ty = blockTop + 7;

  pdf.text(lang === "en" ? "Subtotal (excl. VAT)" : "Sous-total HT", labelX, ty);
  pdf.text(formatMoney(doc.totals.sousTotalHT), valueX, ty, { align: "right" });
  ty += 6;

  pdf.text(lang === "en" ? "Total VAT" : "Total TVA", labelX, ty);
  pdf.text(formatMoney(doc.totals.totalTVA), valueX, ty, { align: "right" });
  ty += 4;

  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(tx, ty, tx + totalsW, ty);
  ty += 4;

  // Highlighted Total TTC
  pdf.setFillColor(...BRAND);
  pdf.rect(tx, ty - 2, totalsW, 12, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(255, 255, 255);
  pdf.text(
    `${lang === "en" ? "Total" : "Total TTC"} (${doc.currency})`,
    labelX,
    ty + 6
  );
  pdf.text(formatMoney(doc.totals.totalTTC), valueX, ty + 6, {
    align: "right",
  });

  const totalsBottom = ty + 14;
  afterY = Math.max(blockTop + leftBoxH, totalsBottom) + 6;

  // ============ AMOUNT IN WORDS (left aligned, full width) ============
  ensureSpace(26);
  const intro = amountInWordsIntro(doc.type, lang);
  const words = amountInWords(doc.totals.totalTTC, doc.currency, lang);

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(...MUTED);
  const introLines = pdf.splitTextToSize(intro, USABLE_W - 30);
  pdf.text(introLines, MARGIN, afterY);
  afterY += 4 * (Array.isArray(introLines) ? introLines.length : 1);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10.5);
  pdf.setTextColor(...TEXT);
  const wordLines = pdf.splitTextToSize(words, USABLE_W - 30);
  pdf.text(wordLines, MARGIN, afterY + 4);
  afterY += 4 * (Array.isArray(wordLines) ? wordLines.length : 1) + 1;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...BRAND);
  pdf.text(currencyWord.toUpperCase(), MARGIN, afterY + 5);
  afterY += 8;

  // ---- QR code (bottom-right of the words area) ----
  if (qrDataUrl) {
    try {
      const qrSize = 22;
      pdf.addImage(
        qrDataUrl,
        "PNG",
        PAGE_W - MARGIN - qrSize,
        afterY - 28,
        qrSize,
        qrSize,
        undefined,
        "FAST"
      );
    } catch {
      // ignore
    }
  }

  // ============ NOTES ============
  if (doc.notes && doc.notes.trim()) {
    ensureSpace(20);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text(lang === "en" ? "NOTES" : "NOTES", MARGIN, afterY);
    afterY += 4;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...TEXT);
    const noteLines = pdf.splitTextToSize(doc.notes, USABLE_W);
    pdf.text(noteLines, MARGIN, afterY);
    afterY += 4 * (Array.isArray(noteLines) ? noteLines.length : 1) + 2;
  }

  // ============ FOOTER on every page with page numbers ============
  const total = pdf.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    pdf.setPage(i);
    drawFooter(pdf, doc, emitter, lang, i, total);
  }

  pdf.save(`${doc.numero}.pdf`);
}

function decimalsForQty(q: number): number {
  return Number.isInteger(q) ? 0 : 2;
}

function detectImageFormat(dataUrl: string): "PNG" | "JPEG" {
  if (
    dataUrl.startsWith("data:image/jpeg") ||
    dataUrl.startsWith("data:image/jpg")
  )
    return "JPEG";
  return "PNG";
}

function amountInWordsIntro(type: DocumentType, lang: Lang): string {
  if (lang === "en") {
    const map: Record<DocumentType, string> = {
      facture: "Total amount of this invoice in words:",
      devis: "Total amount of this quote in words:",
      bl: "Total amount of this delivery note in words:",
      bc: "Total amount of this purchase order in words:",
    };
    return map[type];
  }
  const map: Record<DocumentType, string> = {
    facture: "Arrêtée la présente facture à la somme de :",
    devis: "Arrêté le présent devis à la somme de :",
    bl: "Arrêté le présent bon de livraison à la somme de :",
    bc: "Arrêté le présent bon de commande à la somme de :",
  };
  return map[type];
}

function drawFooter(
  pdf: jsPDF,
  doc: InvoiceDocument,
  emitter: EmitterSettings,
  lang: Lang,
  page?: number,
  totalPages?: number
) {
  const y = PAGE_H - FOOTER_RESERVED + 2;

  // Separator line
  pdf.setDrawColor(...BORDER);
  pdf.setLineWidth(0.3);
  pdf.line(MARGIN, y, PAGE_W - MARGIN, y);

  const legal = doc.legal;
  const v = (a?: string, b?: string) => a || b || "";

  // Line 1: legal form + capital
  const formeJ = v(legal.formeJuridique, emitter.formeJuridique);
  const capital = v(legal.capital, emitter.capital);
  const line1Parts: string[] = [];
  if (formeJ) line1Parts.push(formeJ);
  if (capital)
    line1Parts.push(`${lang === "en" ? "Capital" : "Capital de"} ${capital}`);
  const line1 = line1Parts.join("  ·  ");

  // Line 2: identifiers
  const ids: string[] = [];
  const rc = v(legal.rc, emitter.rc);
  const patente = v(legal.patente, emitter.patente);
  const ifv = v(legal.if, emitter.if);
  const icev = v(legal.ice, emitter.ice);
  const cnss = v(legal.cnss, emitter.cnss);
  if (rc) ids.push(`R.C : ${rc}`);
  if (patente) ids.push(`Patente : ${patente}`);
  if (ifv) ids.push(`I.F : ${ifv}`);
  if (icev) ids.push(`ICE : ${icev}`);
  if (cnss) ids.push(`CNSS : ${cnss}`);
  const line2 = ids.join("  |  ");

  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  pdf.setTextColor(...MUTED);

  let footerY = y + 4;
  if (line1) {
    const wrap1 = pdf.splitTextToSize(line1, PAGE_W - MARGIN * 2 - 30);
    pdf.text(wrap1, MARGIN, footerY);
    footerY += 3.8 * (Array.isArray(wrap1) ? wrap1.length : 1);
  }
  if (line2) {
    const wrap2 = pdf.splitTextToSize(line2, PAGE_W - MARGIN * 2 - 30);
    pdf.text(wrap2, MARGIN, footerY);
    footerY += 3.8 * (Array.isArray(wrap2) ? wrap2.length : 1);
  }
  if (!line1 && !line2) {
    pdf.text(emitter.nom || " ", MARGIN, footerY);
  }

  if (page && totalPages) {
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text(
      `${lang === "en" ? "Page" : "Page"} ${page} / ${totalPages}`,
      PAGE_W - MARGIN,
      PAGE_H - 6,
      { align: "right" }
    );
  }
}
