import React from 'react';
import { Document, Page, Text, View, StyleSheet, Image, Svg, Path, Font } from '@react-pdf/renderer';
import type { Invoice } from '@m-decorator/shared';

// Register standard fonts for bold support
Font.register({
  family: 'Helvetica-Neue',
  fonts: [
    { src: 'https://cdn.jsdelivr.net/npm/open-sans-all@0.1.3/fonts/open-sans-regular.ttf' },
    { src: 'https://cdn.jsdelivr.net/npm/open-sans-all@0.1.3/fonts/open-sans-600.ttf', fontWeight: 'bold' }
  ]
});

// Helper for formatting date
function formatDateModern(dateStr?: string | null) {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length === 3) return `${parts[2]}-${parts[1]}-${parts[0]}`;
  return dateStr;
}

const formatCurrency = (val: number) => `Rs. ${Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// 2026 Ultra-Premium Color Palette
const bgPaper = '#FAFAFA'; 
const primaryDark = '#111827'; 
const secondaryText = '#6B7280'; 
const faintLine = '#E5E7EB'; 
const darkCard = '#111827'; 
const darkCardText = '#F9FAFB'; 
const darkCardLabel = '#9CA3AF'; 

const styles = StyleSheet.create({
  page: {
    backgroundColor: bgPaper,
    fontFamily: 'Helvetica',
    position: 'relative'
  },
  topAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: primaryDark,
  },
  bgShape: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 300,
    height: 380,
  },
  marginContainer: {
    padding: 50,
    paddingTop: 50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 45,
  },
  logoBox: {
    width: 76,
    height: 76,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: faintLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 48,
    height: 48,
  },
  title: {
    fontSize: 38,
    fontFamily: 'Helvetica-Bold',
    color: primaryDark,
    letterSpacing: 4,
    textTransform: 'uppercase',
    marginTop: 15,
  },
  twoCol: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 36,
  },
  col: {
    width: '45%',
  },
  metaLabel: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: secondaryText,
    letterSpacing: 1.5,
    marginBottom: 16,
  },
  metaName: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: primaryDark,
    marginBottom: 10,
  },
  metaText: {
    fontSize: 9,
    color: secondaryText,
    marginBottom: 4,
    lineHeight: 1.4,
  },
  darkCard: {
    backgroundColor: darkCard,
    borderRadius: 6,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 40,
  },
  darkCardItem: {
    flex: 1,
  },
  darkCardCenter: {
    alignItems: 'center'
  },
  darkCardRight: {
    alignItems: 'flex-end'
  },
  darkCardLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    color: darkCardLabel,
    letterSpacing: 1.5,
    marginBottom: 10,
  },
  darkCardValue: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: darkCardText,
  },
  table: {
    width: '100%',
  },
  tableHeader: {
    flexDirection: 'row',
    borderTopWidth: 2,
    borderTopColor: primaryDark,
    borderBottomWidth: 1,
    borderBottomColor: primaryDark,
    paddingVertical: 12,
    marginBottom: 10,
  },
  th: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: primaryDark,
    letterSpacing: 1.5,
  },
  thDesc: { flex: 2 },
  thType: { flex: 1 },
  thQty: { width: 50, textAlign: 'right' },
  thPrice: { width: 80, textAlign: 'right' },
  thTotal: { width: 80, textAlign: 'right' },
  categoryBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  categoryHighlight: {
    width: 4,
    height: 18,
    backgroundColor: primaryDark,
    marginRight: 10,
  },
  categoryTitle: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    color: primaryDark,
    letterSpacing: 3,
    textTransform: 'uppercase'
  },
  tr: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: faintLine,
  },
  tdDesc: { flex: 2, fontSize: 10, color: primaryDark },
  tdType: { flex: 1, fontSize: 10, color: secondaryText },
  tdQty: { width: 50, textAlign: 'right', fontSize: 10, color: secondaryText },
  tdPrice: { width: 80, textAlign: 'right', fontSize: 10, color: secondaryText },
  tdTotal: { width: 80, textAlign: 'right', fontSize: 10, color: primaryDark },
  totalContainer: {
    alignItems: 'flex-end',
    marginTop: 20,
  },
  totalBox: {
    width: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: faintLine,
    padding: 16,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  totalRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: faintLine,
    paddingBottom: 10,
  },
  taxLabel: { fontSize: 10, color: secondaryText, letterSpacing: 1 },
  taxValue: { fontSize: 10, fontFamily: 'Helvetica-Bold', color: primaryDark },
  totalLabel: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: primaryDark, letterSpacing: 1.5 },
  totalValue: { fontSize: 15, fontFamily: 'Helvetica-Bold', color: primaryDark },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 50,
    right: 50,
    textAlign: 'center',
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: secondaryText,
    letterSpacing: 1,
  },
  receiptPaymentDetails: {
    marginTop: 30,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: faintLine,
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  paymentBlock: {
    flex: 1
  }
});

// Helper for parsing text like "Gypsum Ceiling [Interior] (*2)"
function parseParts(txt: string) {
  let name = txt;
  let type = '';
  let qty = 1;
  const typeRe = /\[([^\]]+)\]/g;
  const typeMatch = typeRe.exec(name);
  if (typeMatch?.[0]) {
    type = (typeMatch[1] || '').trim();
    name = name.replace(typeMatch[0], '').trim();
  }
  const qtyRe = /\(\*(\d+)\)/g;
  const qtyMatch = qtyRe.exec(name);
  if (qtyMatch?.[1]) {
    const n = parseInt(qtyMatch[1], 10);
    if (!Number.isNaN(n) && n > 0) qty = n;
    name = name.replace(qtyMatch[0], '').trim();
  }
  name = name.replace(/\s{2,}/g, ' ').replace(/\s+\)/g, ')').replace(/\(\s+/g, '(').trim();
  return { name, type, qty };
}

interface InvoiceDocumentProps {
  invoice: Invoice;
}

export const InvoiceDocument: React.FC<InvoiceDocumentProps> = ({ invoice }) => {
  const { docType = 'invoice', company, client, items = [], taxRate = 0 } = invoice;
  const isQuote = docType === 'quote';
  const isReceipt = docType === 'receipt';

  const subtotal = items.reduce((acc, item) => acc + (Number(item.quantity) * Number(item.unitPrice) || 0), 0);
  const taxAmount = subtotal * Number(taxRate);
  const totalAmount = subtotal + taxAmount;

  // Group items by category (text before " - ")
  const groups: Record<string, any[]> = {};
  items.forEach(it => {
    const desc = (it.description || '-').trim();
    const splitIdx = desc.indexOf(' - ');
    const cat = splitIdx > -1 ? desc.slice(0, splitIdx).trim() : 'Items';
    const itemText = splitIdx > -1 ? desc.slice(splitIdx + 3).trim() : desc;
    if (!groups[cat]) groups[cat] = [];
    groups[cat].push({ ...it, text: itemText });
  });

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.topAccentBar} fixed />
        
        {/* Background SVG Shape */}
        <Svg style={styles.bgShape} viewBox="0 0 100 100" preserveAspectRatio="none" fixed>
          <Path d="M 45 0 L 100 0 L 100 45 Z" fill="#F3F4F6" />
        </Svg>

        <View style={styles.marginContainer}>
          
          {/* HEADER */}
          <View style={styles.header}>
            <View style={styles.logoBox}>
              <Image src="/mlogo.png" style={styles.logo} />
            </View>
            <Text style={styles.title}>{docType}</Text>
          </View>

          {/* TWO COL: FROM & BILLED TO */}
          <View style={styles.twoCol}>
            <View style={styles.col}>
              <Text style={styles.metaLabel}>FROM</Text>
              <Text style={styles.metaName}>{company?.name || 'Company'}</Text>
              {company?.address && company.address.split(',').map((p, i) => <Text key={i} style={styles.metaText}>{p.trim()}</Text>)}
              {company?.phone && <Text style={styles.metaText}>+91 {company.phone.replace('+91', '').trim()}</Text>}
              {company?.email && <Text style={styles.metaText}>{company.email}</Text>}
            </View>
            <View style={styles.col}>
              {(client?.name || client?.address) && (
                <>
                  <Text style={styles.metaLabel}>BILLED TO</Text>
                  <Text style={styles.metaName}>{client?.title ? `${client.title}. ` : ''}{client?.name}</Text>
                  {client?.address && client.address.split(',').map((p, i) => <Text key={i} style={styles.metaText}>{p.trim()}</Text>)}
                  {client?.phone && <Text style={styles.metaText}>{client.phone}</Text>}
                  {client?.email && <Text style={styles.metaText}>{client.email}</Text>}
                </>
              )}
            </View>
          </View>

          {/* STRIKING DARK META CARD */}
          <View style={styles.darkCard}>
            <View style={styles.darkCardItem}>
              <Text style={styles.darkCardLabel}>{isQuote ? 'QUOTE NO' : isReceipt ? 'RECEIPT NO' : 'INVOICE NO'}</Text>
              <Text style={styles.darkCardValue}>{invoice.invoiceNumber || '-'}</Text>
            </View>
            {!isReceipt && invoice.dueDate && (
              <View style={[styles.darkCardItem, styles.darkCardCenter]}>
                <Text style={styles.darkCardLabel}>DUE DATE</Text>
                <Text style={styles.darkCardValue}>{formatDateModern(invoice.dueDate)}</Text>
              </View>
            )}
            <View style={[styles.darkCardItem, styles.darkCardRight]}>
              <Text style={styles.darkCardLabel}>{isQuote ? 'QUOTE DATE' : isReceipt ? 'RECEIVED DATE' : 'INVOICE DATE'}</Text>
              <Text style={styles.darkCardValue}>{formatDateModern(invoice.invoiceDate)}</Text>
            </View>
          </View>

          {/* TABLE (Invoice / Quote) */}
          {!isReceipt && (
            <View style={styles.table}>
              <View style={styles.tableHeader}>
                <Text style={[styles.th, styles.thDesc]}>DESCRIPTION</Text>
                {isQuote && <Text style={[styles.th, styles.thType]}>TYPE</Text>}
                <Text style={[styles.th, styles.thQty]}>QTY</Text>
                {!isQuote && <Text style={[styles.th, styles.thPrice]}>UNIT PRICE</Text>}
                {!isQuote && <Text style={[styles.th, styles.thTotal]}>AMOUNT</Text>}
              </View>

              {Object.entries(groups).map(([cat, catItems]) => (
                <React.Fragment key={cat}>
                  <View style={styles.categoryBox}>
                    <View style={styles.categoryHighlight} />
                    <Text style={styles.categoryTitle}>{cat}</Text>
                  </View>
                  {catItems.map((item, idx) => {
                    const { name, type, qty } = parseParts(item.text);
                    const lineAmount = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
                    return (
                      <View key={idx} style={styles.tr}>
                        <Text style={styles.tdDesc}>{name}</Text>
                        {isQuote && <Text style={styles.tdType}>{type || '-'}</Text>}
                        {isQuote ? (
                          <Text style={[styles.tdQty, { color: primaryDark }]}>{qty}</Text>
                        ) : (
                          <>
                            <Text style={styles.tdQty}>{item.quantity}</Text>
                            <Text style={styles.tdPrice}>{formatCurrency(item.unitPrice || 0)}</Text>
                            <Text style={styles.tdTotal}>{formatCurrency(lineAmount)}</Text>
                          </>
                        )}
                      </View>
                    );
                  })}
                </React.Fragment>
              ))}
            </View>
          )}

          {/* TOTALS (Invoice) */}
          {!isQuote && !isReceipt && (
            <View style={styles.totalContainer}>
              <View style={styles.totalBox}>
                {taxRate > 0 && (
                  <View style={[styles.totalRow, styles.totalRowBorder]}>
                    <Text style={styles.taxLabel}>TAX ({(Number(taxRate) * 100).toFixed(2)}%)</Text>
                    <Text style={styles.taxValue}>{formatCurrency(taxAmount)}</Text>
                  </View>
                )}
                <View style={[styles.totalRow, { marginBottom: 0 }]}>
                  <Text style={styles.totalLabel}>TOTAL</Text>
                  <Text style={styles.totalValue}>{formatCurrency(totalAmount)}</Text>
                </View>
              </View>
            </View>
          )}

          {/* PAYMENT DETAILS (Receipt) */}
          {isReceipt && invoice.payment && (
            <>
              <Text style={[styles.th, { marginTop: 30 }]}>PAYMENT DETAILS</Text>
              <View style={styles.receiptPaymentDetails}>
                <View style={styles.paymentBlock}>
                  <Text style={styles.darkCardLabel}>AMOUNT RECEIVED</Text>
                  <Text style={styles.metaName}>{formatCurrency(invoice.payment.amount)}</Text>
                </View>
                <View style={styles.paymentBlock}>
                  <Text style={styles.darkCardLabel}>DATE</Text>
                  <Text style={styles.metaName}>{formatDateModern(invoice.payment.date)}</Text>
                </View>
                <View style={styles.paymentBlock}>
                  <Text style={styles.darkCardLabel}>METHOD</Text>
                  <Text style={styles.metaName}>{invoice.payment.method || '-'}</Text>
                </View>
                <View style={styles.paymentBlock}>
                  <Text style={styles.darkCardLabel}>TYPE</Text>
                  <Text style={styles.metaName}>{invoice.payment.type || '-'}</Text>
                </View>
              </View>
            </>
          )}

        </View>
        <Text style={styles.footer} fixed>Thank you for the business!</Text>
      </Page>
    </Document>
  );
};
