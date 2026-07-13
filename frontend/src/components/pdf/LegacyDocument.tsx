import React from 'react';
import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import type { Invoice } from '@m-decorator/shared';

const formatCurrency = (val: number) =>
  `Rs. ${Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatNumberIN = (val: number) =>
  Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function getHeading(docType?: string) {
  switch (docType) {
    case 'quote': return 'Quotation';
    case 'receipt': return 'Receipt';
    default: return 'Invoice';
  }
}
function getNumberLabel(docType?: string) {
  switch (docType) {
    case 'quote': return 'Quote No';
    case 'receipt': return 'Receipt No';
    default: return 'Invoice No';
  }
}
function getDateLabel(docType?: string) {
  switch (docType) {
    case 'quote': return 'Quote Date';
    case 'receipt': return 'Receipt Date';
    default: return 'Invoice Date';
  }
}

const pink = '#ff7eb3';
const pinkReceipt = '#ff7fb5';
const brandDark = '#7a234b';
const cardBorder = '#f3d5e6';
const textDark = '#111827';
const textMuted = '#374151';
const textGray = '#6b7280';
const pinkBg = '#fff6fb';
const zebraRow = '#fffaff';
const borderColor = '#EADCF5';

const s = StyleSheet.create({
  page: {
    fontFamily: 'Helvetica',
    position: 'relative',
  },
  pageBorder: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    bottom: 20,
    borderWidth: 2,
    borderColor: borderColor,
    borderRadius: 12,
  },
  headerBox: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    height: 72,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  headerBoxQuote: {
    height: 96,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: '100%',
    paddingHorizontal: 24,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoChip: {
    width: 54,
    height: 54,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#f7a7c7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  logoImg: {
    width: 40,
    height: 40,
  },
  monogram: {
    fontSize: 22,
    fontFamily: 'Helvetica-Bold',
    color: brandDark,
  },
  companyName: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: 'Helvetica-Bold',
    color: '#FFFFFF',
  },
  metaBlock: {
    position: 'absolute',
    left: 110,
    top: 40,
  },
  metaText: {
    fontSize: 10,
    color: '#FFFFFF',
  },
  body: {
    paddingHorizontal: 30,
  },
  twoCol: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  infoCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: cardBorder,
    padding: 12,
    minHeight: 100,
  },
  cardTitle: {
    fontSize: 11,
    color: brandDark,
    marginBottom: 4,
  },
  cardName: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: textDark,
    marginBottom: 2,
  },
  cardLine: {
    fontSize: 10,
    color: textMuted,
    marginBottom: 2,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: pinkBg,
    borderRadius: 6,
    padding: 8,
    marginBottom: 2,
  },
  thText: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: brandDark,
  },
  tr: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  trZebra: {
    backgroundColor: zebraRow,
  },
  tdText: {
    fontSize: 10,
    color: textDark,
  },
  colDesc: { flex: 3 },
  colQty: { width: 40, textAlign: 'right' },
  colPrice: { width: 80, textAlign: 'right' },
  colAmount: { width: 80, textAlign: 'right' },
  totalCard: {
    width: 240,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: cardBorder,
    padding: 12,
    alignSelf: 'flex-end',
    marginTop: 12,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  totalLabelSmall: { fontSize: 9, color: textGray },
  totalValueSmall: { fontSize: 11, fontFamily: 'Helvetica-Bold', color: textDark },
  totalLabelBig: { fontSize: 9, color: textGray },
  totalValueBig: { fontSize: 12, fontFamily: 'Helvetica-Bold', color: textDark },
  footerInvoice: {
    position: 'absolute',
    bottom: 30,
    left: 30,
    right: 30,
    textAlign: 'center',
    fontSize: 10,
    color: textGray,
  },
  // Receipt specific
  receiptSummaryBand: {
    backgroundColor: pinkBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  receiptSummaryLabel: {
    fontSize: 11,
    color: brandDark,
    marginBottom: 4,
  },
  receiptSummaryAmount: {
    fontSize: 22,
    fontFamily: 'Helvetica-Bold',
    color: textDark,
  },
  receiptSummaryDate: {
    fontSize: 10,
    color: textGray,
    marginTop: 4,
  },
  receiptDetailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: cardBorder,
    padding: 12,
  },
  receiptDetailsTitle: {
    fontSize: 11,
    color: brandDark,
    marginBottom: 10,
  },
  receiptRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  receiptRowLabel: {
    fontSize: 10,
    color: textMuted,
  },
  receiptRowValue: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: textDark,
  },
  footerReceipt: {
    marginTop: 60,
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: pinkReceipt,
  },
  bgCircle1: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: '#FFE9F2',
    opacity: 0.4,
    right: -20,
    bottom: 40,
  },
  bgCircle2: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#FFF2F8',
    opacity: 0.28,
    left: 30,
    bottom: 120,
  },
});

interface LegacyDocumentProps {
  invoice: Invoice;
}

export const LegacyDocument: React.FC<LegacyDocumentProps> = ({ invoice }) => {
  const { docType = 'invoice', company, client, items = [], taxRate = 0 } = invoice;
  const isQuote = docType === 'quote';
  const isReceipt = docType === 'receipt';
  const headerColor = isReceipt ? pinkReceipt : pink;

  const subtotal = items.reduce((acc, item) => acc + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0), 0);
  const taxAmount = subtotal * Number(taxRate);
  const totalAmount = subtotal + taxAmount;

  const billToLines: string[] = [];
  const titleText = client?.title ? `${client.title}. ` : '';
  const displayName = `${titleText}${client?.name || ''}`.trim();
  if (displayName) billToLines.push(displayName);
  if (client?.address) billToLines.push(client.address);
  if (client?.phone) billToLines.push(`Phone: ${client.phone}`);
  if (client?.email) billToLines.push(`Email: ${client.email}`);

  const fromLines: string[] = [];
  fromLines.push(company?.name || '-');
  if (company?.address) fromLines.push(company.address);
  if (company?.phone) fromLines.push(`Phone: ${company.phone}`);
  if (company?.email) fromLines.push(`Email: ${company.email}`);

  const headerHeight = isQuote ? 96 : 72;

  return (
    <Document>
      <Page size="A4" style={s.page}>
        {/* Page Border */}
        <View style={s.pageBorder} fixed />

        {/* Receipt background circles */}
        {isReceipt && (
          <>
            <View style={s.bgCircle1} />
            <View style={s.bgCircle2} />
          </>
        )}

        {/* Pink Header */}
        <View style={[s.headerBox, isQuote ? s.headerBoxQuote : {}, { backgroundColor: headerColor }] as any} fixed>
          <View style={s.headerContent}>
            <View style={s.headerLeft}>
              <View style={s.logoChip}>
                <Image src="/mlogo.png" style={s.logoImg} />
              </View>
              <View>
                <Text style={s.companyName}>{company?.name || 'Company'}</Text>
                <Text style={[s.metaText, { marginTop: 4 }]}>{getNumberLabel(docType)}: {invoice.invoiceNumber || '-'}</Text>
                <Text style={s.metaText}>{getDateLabel(docType)}: {invoice.invoiceDate || '-'}</Text>
                {invoice.dueDate && !isReceipt && <Text style={s.metaText}>Valid Till: {invoice.dueDate}</Text>}
              </View>
            </View>
            <Text style={s.headerTitle}>{getHeading(docType)}</Text>
          </View>
        </View>

        {/* Body Content */}
        <View style={[s.body, { marginTop: headerHeight + 36 }]}>
          {/* Info Cards */}
          <View style={s.twoCol}>
            {billToLines.length > 0 && (
              <View style={s.infoCard}>
                <Text style={s.cardTitle}>Bill to</Text>
                <Text style={s.cardName}>{billToLines[0]}</Text>
                {billToLines.slice(1).map((line, i) => (
                  <Text key={i} style={s.cardLine}>{line}</Text>
                ))}
              </View>
            )}
            <View style={s.infoCard}>
              <Text style={s.cardTitle}>From</Text>
              <Text style={s.cardName}>{fromLines[0]}</Text>
              {fromLines.slice(1).map((line, i) => (
                <Text key={i} style={s.cardLine}>{line}</Text>
              ))}
            </View>
          </View>

          {/* Table (Invoice / Quote) */}
          {!isReceipt && (
            <>
              <View style={s.tableHeader}>
                <Text style={[s.thText, s.colDesc]}>Description</Text>
                <Text style={[s.thText, s.colQty]}>Qty</Text>
                {!isQuote && <Text style={[s.thText, s.colPrice]}>Unit Price</Text>}
                {!isQuote && <Text style={[s.thText, s.colAmount]}>Amount</Text>}
              </View>
              {items.map((item, idx) => {
                const amount = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
                return (
                  <View key={idx} style={[s.tr, idx % 2 === 1 ? s.trZebra : {}] as any}>
                    <Text style={[s.tdText, s.colDesc]}>{item.description || '-'}</Text>
                    <Text style={[s.tdText, s.colQty]}>{item.quantity}</Text>
                    {!isQuote && <Text style={[s.tdText, s.colPrice]}>{formatCurrency(item.unitPrice || 0)}</Text>}
                    {!isQuote && <Text style={[s.tdText, s.colAmount]}>{formatCurrency(amount)}</Text>}
                  </View>
                );
              })}

              {/* Totals */}
              {!isQuote && (
                <View style={s.totalCard}>
                  {taxRate > 0 && (
                    <View style={s.totalRow}>
                      <Text style={s.totalLabelSmall}>Tax</Text>
                      <Text style={s.totalValueSmall}>{formatCurrency(taxAmount)}</Text>
                    </View>
                  )}
                  <View style={s.totalRow}>
                    <Text style={s.totalLabelBig}>Total</Text>
                    <Text style={s.totalValueBig}>{formatCurrency(totalAmount)}</Text>
                  </View>
                </View>
              )}
            </>
          )}

          {/* Receipt Layout */}
          {isReceipt && invoice.payment && (
            <>
              {/* Summary Band */}
              <View style={s.receiptSummaryBand}>
                <Text style={s.receiptSummaryLabel}>Payment received</Text>
                <Text style={s.receiptSummaryAmount}>Rs. {formatNumberIN(invoice.payment.amount)}</Text>
                {invoice.payment.date && (
                  <Text style={s.receiptSummaryDate}>on {invoice.payment.date}</Text>
                )}
              </View>

              {/* Details Card */}
              <View style={s.receiptDetailsCard}>
                <Text style={s.receiptDetailsTitle}>Payment details</Text>
                <View style={s.receiptRow}>
                  <Text style={s.receiptRowLabel}>Amount Received</Text>
                  <Text style={s.receiptRowValue}>Rs. {formatNumberIN(invoice.payment.amount)}</Text>
                </View>
                {invoice.payment.type && (
                  <View style={s.receiptRow}>
                    <Text style={s.receiptRowLabel}>Payment Type</Text>
                    <Text style={s.receiptRowValue}>{invoice.payment.type}</Text>
                  </View>
                )}
                {invoice.payment.method && (
                  <View style={s.receiptRow}>
                    <Text style={s.receiptRowLabel}>Method</Text>
                    <Text style={s.receiptRowValue}>{invoice.payment.method}</Text>
                  </View>
                )}
                {invoice.payment.date && (
                  <View style={s.receiptRow}>
                    <Text style={s.receiptRowLabel}>Received Date</Text>
                    <Text style={s.receiptRowValue}>{invoice.payment.date}</Text>
                  </View>
                )}
              </View>

              {/* Receipt Footer */}
              <Text style={s.footerReceipt}>Thank you for the business!</Text>
            </>
          )}
        </View>

        {/* Footer (pinned to bottom for invoice/quote) */}
        {!isReceipt && (
          <Text style={s.footerInvoice} fixed>Thank you for business!</Text>
        )}
      </Page>
    </Document>
  );
};
