import type { Response } from "express";
import { Invoice } from "../types.js";
import {
  startDoc,
  resolveFonts,
  border,
  header,
  getHeading,
  getHeaderHeight,
  drawPictogram,
  formatNumberIN,
  drawRupeeLucideIcon,
  buildPdfFilename,
  PAGE_BOTTOM_RESERVE,
} from "./utils.js";

function drawInfoCard(
  doc: any,
  x: number,
  y: number,
  width: number,
  height: number,
  title: string,
  lines: string[],
  fonts: any
): void {
  doc.save();
  doc.roundedRect(x, y, width, height, 10).fill("#ffffff");
  doc
    .lineWidth(1)
    .strokeColor("#f3d5e6")
    .roundedRect(x, y, width, height, 10)
    .stroke();
  doc
    .fillColor("#7a234b")
    .font(fonts.fontRegular)
    .fontSize(11)
    .text(title, x + 12, y + 10);
  doc
    .fillColor("#111827")
    .font(fonts.fontBold)
    .fontSize(12)
    .text(lines[0], x + 12, y + 28, { width: width - 24 });
  doc.fillColor("#374151").font(fonts.fontRegular).fontSize(10);
  for (let i = 1; i < lines.length; i++) {
    doc.text(lines[i], x + 12, doc.y + 2, { width: width - 24 });
  }
  doc.restore();
}

export function renderReceipt(res: Response, invoice: Invoice): void {
  const filename = buildPdfFilename(invoice);
  const doc = startDoc(res, filename);
  const { page } = doc as any;
  const pageWidth = page.width;
  const pageHeight = page.height;
  const fonts = resolveFonts(doc);

  border(doc);
  header(doc, fonts, getHeading(invoice.docType), invoice);

  // receipt background decoration (subtle, pleasing circles)
  doc.save();
  doc
    .fillColor("#FFE9F2")
    .fillOpacity(0.4)
    .circle(pageWidth - 120, pageHeight - 160, 140)
    .fill();
  doc
    .fillColor("#FFF2F8")
    .fillOpacity(0.28)
    .circle(140, pageHeight - 220, 110)
    .fill();
  doc
    .fillColor("#FFF7FB")
    .fillOpacity(0.18)
    .circle(pageWidth - 260, 260, 90)
    .fill();
  doc.fillOpacity(1).restore();

  const borderX = 20;
  const borderW = pageWidth - 40;
  const inset = 10;
  const contentLeft = borderX + inset;
  const contentRight = borderX + borderW - inset;
  const contentWidth = contentRight - contentLeft;

  // info cards
  let cursorY = 20 + getHeaderHeight(invoice.docType) + 16;
  const gap = 16;
  const cardW = Math.floor((contentWidth - gap) / 2);
  const leftX = contentLeft;
  const rightX = leftX + cardW + gap;
  const cardH = 120;

  // Bill to card
  const billToLines: string[] = [];
  const titleText = invoice.client?.title ? `${invoice.client.title}. ` : "";
  const displayName = `${titleText}${invoice.client?.name || ""}`;
  if (displayName.trim()) {
    billToLines.push(displayName.trim());
  }
  if (invoice.client?.address) billToLines.push(invoice.client.address);
  if (invoice.client?.phone) billToLines.push(`Phone: ${invoice.client.phone}`);
  if (invoice.client?.email) billToLines.push(`Email: ${invoice.client.email}`);
  
  // Only draw Bill to card if there is client information
  if (billToLines.length > 0) {
    drawInfoCard(
      doc,
      leftX,
      cursorY,
      cardW,
      cardH,
      "Bill to",
      billToLines,
      fonts
    );
  }

  // From card
  const fromLines: string[] = [];
  fromLines.push(invoice.company?.name || "-");
  if (invoice.company?.address) fromLines.push(invoice.company.address);
  if (invoice.company?.phone) fromLines.push(`Phone: ${invoice.company.phone}`);
  if (invoice.company?.email) fromLines.push(`Email: ${invoice.company.email}`);
  
  // Position From card based on whether Bill to card exists
  const fromCardX = billToLines.length > 0 ? rightX : leftX;
  drawInfoCard(doc, fromCardX, cursorY, cardW, cardH, "From", fromLines, fonts);

  doc.y = cursorY + cardH + 16;

  // summary band
  const contentX = contentLeft;
  const contentW = contentWidth;
  const pay = invoice.payment;
  const amount = pay?.amount ?? 0;
  const rows =
    1 + // Amount
    (pay?.type ? 1 : 0) + // Payment type
    (pay?.method ? 1 : 0) + // Method
    2; // Date + Time
  const summaryH = 64;
  const detailsGapAbove = 12;
  const rowH = 18;
  const dH = 28 + rows * rowH;
  let sumY = doc.y as number;
  const needed = summaryH + detailsGapAbove + dH + 32;
  if (sumY + needed > pageHeight - PAGE_BOTTOM_RESERVE) {
    doc.addPage();
    border(doc);
    doc.y = 50;
    sumY = doc.y as number;
  }

  doc.save();
  doc.roundedRect(contentX, sumY, contentW, 64, 12).fill("#fff6fb");
  doc
    .fillColor("#7a234b")
    .font(fonts.fontRegular)
    .fontSize(11)
    .text("Payment received", contentX + 16, sumY + 12);

  const amtFontSize = 22;
  const amountText = formatNumberIN(amount);
  doc.font(fonts.fontBold).fontSize(amtFontSize);
  const amtTextWidth = doc.widthOfString(amountText);
  const rupeeSize = 18;
  const gap2 = 6;
  const totalW = rupeeSize + gap2 + amtTextWidth;
  const startX = contentX + Math.max(0, Math.floor((contentW - totalW) / 2));
  const textY = sumY + 6;
  const lineH = doc.currentLineHeight();
  const iconY = Math.round(textY + (lineH - rupeeSize) / 2);
  drawRupeeLucideIcon(doc, startX, iconY, rupeeSize, "#111827");
  doc
    .fillColor("#111827")
    .text(amountText, startX + rupeeSize + gap2, textY, {
      width: amtTextWidth,
    });

  if (pay?.date) {
    const dateY = sumY + 36;
    const label = `on ${pay.date}`;
    const w = doc.font(fonts.fontRegular).fontSize(10).widthOfString(label);
    const endX = contentX + contentW - 16;
    const start = endX - w;
    drawPictogram(doc, start - 18, dateY - 2, "date");
    doc
      .fillColor("#6b7280")
      .font(fonts.fontRegular)
      .fontSize(10)
      .text(label, start, dateY, { width: w });
  }
  doc.restore();

  // details card
  const dY = sumY + summaryH + detailsGapAbove;
  const mid = contentX + Math.floor(contentW / 2);
  doc.save();
  doc.roundedRect(contentX, dY, contentW, dH, 10).fill("#ffffff");
  doc
    .lineWidth(1)
    .strokeColor("#f3d5e6")
    .roundedRect(contentX, dY, contentW, dH, 10)
    .stroke();
  doc
    .fillColor("#7a234b")
    .font(fonts.fontRegular)
    .fontSize(11)
    .text("Payment details", contentX + 12, dY + 10);
  doc.fillColor("#374151").font(fonts.fontRegular).fontSize(10);

  let ly = dY + 34;
  drawPictogram(doc, contentX + 12, ly - 1, "amount");
  doc
    .font(fonts.fontRegular)
    .fillColor("#374151")
    .text("Amount Received", contentX + 12 + 22, ly);
  {
    const amountText2 = formatNumberIN(amount);
    const amtW2 = doc
      .font(fonts.fontBold)
      .fontSize(10)
      .widthOfString(amountText2);
    const rupeeSize2 = 10;
    const gapX = 4;
    const endX = mid - 12;
    const startX2 = endX - (rupeeSize2 + gapX + amtW2);
    drawRupeeLucideIcon(doc, startX2, ly + 0, rupeeSize2, "#111827");
    doc
      .font(fonts.fontBold)
      .fillColor("#111827")
      .text(amountText2, startX2 + rupeeSize2 + gapX, ly, { width: amtW2 });
  }

  ly += rowH;
  if (pay?.type) {
    drawPictogram(doc, contentX + 12, ly - 2, "paymentType");
    doc.text("Payment Type", contentX + 12 + 22, ly);
    doc
      .font(fonts.fontBold)
      .fillColor("#111827")
      .text(String(pay.type), contentX + 140, ly, {
        width: mid - (contentX + 140) - 12,
        align: "right",
      });
    doc.font(fonts.fontRegular).fillColor("#374151");
    ly += rowH;
  }
  if (pay?.method) {
    drawPictogram(doc, contentX + 12, ly - 2, "method");
    doc.text("Method", contentX + 12 + 22, ly);
    doc
      .font(fonts.fontBold)
      .fillColor("#111827")
      .text(String(pay.method), contentX + 140, ly, {
        width: mid - (contentX + 140) - 12,
        align: "right",
      });
    doc.font(fonts.fontRegular).fillColor("#374151");
  }

  let ry = dY + 34;
  if (pay?.date) {
    drawPictogram(doc, mid + 12, ry - 4, "receivedDate");
    doc.text("Received Date", mid + 12 + 22, ry);
    doc
      .font(fonts.fontBold)
      .fillColor("#111827")
      .text(pay.date, mid + 120, ry, {
        width: contentLeft + contentW - (mid + 120) - 12,
        align: "right",
      });
    doc.font(fonts.fontRegular).fillColor("#374151");

    const timeIso =
      typeof pay.date === "string" && pay.date.length > 10 ? pay.date : null;
    const timeStr = timeIso
      ? new Date(timeIso).toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        });
    ry += rowH;
    drawPictogram(doc, mid + 12, ry - 4, "time");
    doc.text("Time", mid + 12 + 22, ry);
    doc
      .font(fonts.fontBold)
      .fillColor("#111827")
      .text(timeStr, mid + 120, ry, {
        width: contentLeft + contentW - (mid + 120) - 12,
        align: "right",
      });
    doc.font(fonts.fontRegular).fillColor("#374151");
  }
  doc.restore();

  // thank you message
  const thankYouY = dY + dH + 126;
  const text = "Thank you for the business!";
  doc.save();
  doc.fontSize(16).fillColor("#ff7fb5");
  const textW = doc.widthOfString(text);
  const textX = pageWidth / 2 - textW / 2;
  doc.text(text, textX, thankYouY, { width: textW + 2, lineBreak: false });
  doc.restore();

  doc.end();
}

export { drawInfoCard };
