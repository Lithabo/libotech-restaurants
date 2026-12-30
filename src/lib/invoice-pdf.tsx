import path from 'node:path';
import { Document, Font, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from '@react-pdf/renderer';
import QRCode from 'qrcode';

// Takeaway Pro's invoice, in the colours and lettering of its own site. Kitchens only ever see the Takeaway Pro name.

export type Invoice = {
  number: string; status: { label: string; tone: 'info' | 'good' | 'bad' | 'neutral' }; issued: string; due: string; amount: string; paid: string | null;
  billTo: { name: string; lines: string[] }; plan: string; business: [string, string][]; title: string; detail: string; bank: [string, string][]; link: string; card: boolean;
};

/** Marks a gap in the business details, so nobody mistakes a sample for a finished invoice. */
const TO_ADD = 'To be added';
const dir = path.join(process.cwd(), 'assets', 'takeawaypro');
const COMPANY = { name: 'Takeaway Pro', phone: '076 474 6836', site: 'takeawaypro.co.za' };
Font.register({ family: 'Archivo', fonts: [{ src: path.join(dir, 'Archivo-Regular.ttf') }, { src: path.join(dir, 'Archivo-Medium.ttf'), fontWeight: 500 }, { src: path.join(dir, 'Archivo-Bold.ttf'), fontWeight: 700 }] });
Font.register({ family: 'Archivo Wide', src: path.join(dir, 'Archivo-Wide.ttf'), fontWeight: 700 });
// Whole words only: a broken account number or address would be read wrongly.
Font.registerHyphenationCallback((w) => [w]);

const MM = 72 / 25.4, green = '#0c3529', leaf = '#0f4a39', yellow = '#fcd95b', ink = '#0f2620', muted = '#4a5d56', line = '#d5dfda', pale = '#bcd3c9';
const tones = { info: yellow, good: '#3ecf8e', bad: '#ff6b6b', neutral: '#9aa6ba' };
const head = { fontFamily: 'Archivo', fontWeight: 700 } as const, heavy = { fontFamily: 'Archivo Wide', fontWeight: 700 } as const;
const s = StyleSheet.create({
  page: { paddingTop: 15 * MM, paddingBottom: 20 * MM, paddingHorizontal: 16 * MM, fontFamily: 'Archivo', fontSize: 9.2, lineHeight: 1.45, color: ink },
  row: { flexDirection: 'row' }, apart: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { ...head, fontSize: 7.2, color: leaf, letterSpacing: 0.6, marginBottom: 1.4 * MM },
  note: { fontSize: 7.8, color: muted }, fact: { marginRight: 9 * MM },
  th: { ...head, fontSize: 7.2, color: muted, letterSpacing: 0.6 }, num: { width: 25 * MM, textAlign: 'right' },
});
const Label = ({ children }: { children: string }) => <Text style={s.label}>{children.toUpperCase()}</Text>;
/** The fonts have no emoji, and one would print as an empty box. */
const plain = (t: string) => t.replace(/[^\n\u0020-\u024f\u2010-\u2026\u202f\u2212]/g, '').trim();

/** Drawn as shapes, so it stays sharp when printed. */
function Qr({ text, size, light }: { text: string; size: number; light?: boolean }) {
  const { modules: m } = QRCode.create(text, { errorCorrectionLevel: light ? 'L' : 'M' });
  let d = '';
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) d += `M${x} ${y}h1.03v1.03h-1.03z`;
  return <Svg width={size} height={size} viewBox={`0 0 ${m.size} ${m.size}`}><Path d={d} fill={green} /></Svg>;
}

export function invoicePdf(i: Invoice): Promise<Buffer> {
  const zero = 'R\u00a00,00', owed = i.paid || i.status.tone === 'neutral' ? zero : i.amount, open = owed !== zero;
  const copy = [`${COMPANY.name}: payment details`, ...i.bank.map((b) => b.join(': ')), `Reference: ${i.number}`, `Amount due: ${i.amount}`].join('\n');
  return renderToBuffer(
    <Document title={`${COMPANY.name} invoice ${i.number}`} author={COMPANY.name} creator={COMPANY.name} producer={COMPANY.name} language="en-ZA">
      <Page size="A4" style={s.page}>
        <View style={[s.apart, { marginBottom: 5 * MM }]}>
          <View><Text style={{ ...heavy, fontSize: 23, letterSpacing: -0.5, lineHeight: 1.1, color: green }}>{COMPANY.name}</Text></View>
          <View style={{ alignItems: 'flex-end', fontSize: 8.2, lineHeight: 1.6, color: muted }}><Text style={{ ...head, fontSize: 9, color: ink }}>{COMPANY.name}</Text><Text>{COMPANY.site}</Text><Text>{COMPANY.phone}</Text></View>
        </View>
        <View style={[s.apart, { backgroundColor: green, color: '#fff', borderRadius: 3 * MM, paddingVertical: 6.5 * MM, paddingHorizontal: 8 * MM, marginBottom: 7 * MM }]}>
          <View><Text style={{ ...heavy, fontSize: 24, letterSpacing: 2.4, lineHeight: 1.15, marginBottom: 3 * MM }}>INVOICE</Text>
            <View style={s.row}>{[['Invoice no.', i.number], ['Issue date', i.issued], ['Due date', i.due]].map(([k, v]) => <View key={k} style={s.fact}><Text style={{ fontSize: 8.2, color: pale }}>{k}</Text><Text style={{ fontSize: 9.4, fontWeight: 700 }}>{v}</Text></View>)}</View></View>
          <View style={{ alignItems: 'flex-end' }}><Text style={{ ...head, fontSize: 7.4, color: pale, letterSpacing: 0.6 }}>{i.paid ? 'PAID IN FULL' : 'BALANCE DUE'}</Text><Text style={{ ...heavy, fontSize: 20, lineHeight: 1.2, marginBottom: 3 * MM }}>{i.paid ? i.amount : owed}</Text>
            <View style={[s.row, { alignItems: 'center', borderWidth: 0.75, borderColor: '#5b7d70', borderRadius: 2.8 * MM, height: 5.6 * MM, paddingHorizontal: 3 * MM }]}><View style={{ width: 1.8 * MM, height: 1.8 * MM, borderRadius: 0.9 * MM, backgroundColor: tones[i.status.tone], marginRight: 1.6 * MM }} /><Text style={{ ...head, fontSize: 7.6, lineHeight: 1.3 }}>{i.status.label}</Text></View></View>
        </View>
        <View style={[s.row, { marginBottom: 6 * MM }]}>
          <View style={{ flex: 1.25, paddingRight: 10 * MM }}><Label>Billed to</Label><Text style={{ ...head, fontSize: 10.5, marginBottom: 2 }}>{plain(i.billTo.name)}</Text>{i.billTo.lines.map((l) => <Text key={l}>{plain(l)}</Text>)}</View>
          <View style={{ flex: 1 }}><Label>Reference</Label>{[['Service', 'Takeaway Pro'], ['Package', i.plan], ...i.business].map(([k, v]) => <View key={k} style={[s.row, { fontSize: 8.6, marginBottom: 1.2 * MM }]}><Text style={{ width: 34 * MM, color: muted }}>{k}</Text><View style={v === TO_ADD ? { backgroundColor: yellow, paddingHorizontal: 1.5 * MM } : {}}><Text style={{ fontWeight: 700 }}>{v}</Text></View></View>)}</View>
        </View>
        <View style={[s.row, { backgroundColor: '#eef3f0', borderTopWidth: 1.5, borderTopColor: green, paddingVertical: 2.2 * MM, paddingHorizontal: 2.4 * MM }]}><Text style={[s.th, { width: 7 * MM }]}>#</Text><Text style={[s.th, { flex: 1 }]}>SERVICE</Text><Text style={[s.th, { width: 12 * MM, textAlign: 'right' }]}>QTY</Text><Text style={[s.th, s.num]}>UNIT PRICE</Text><Text style={[s.th, s.num]}>AMOUNT</Text></View>
        <View style={[s.row, { borderBottomWidth: 0.75, borderBottomColor: line, paddingVertical: 2.6 * MM, paddingHorizontal: 2.4 * MM, marginBottom: 5.5 * MM }]}><Text style={{ ...head, fontSize: 8.6, color: muted, width: 7 * MM }}>01</Text><View style={{ flex: 1 }}><Text style={{ ...head, fontSize: 9 }}>{i.title}</Text><Text style={{ fontSize: 8.2, color: muted }}>{plain(i.detail)}</Text></View><Text style={{ width: 12 * MM, textAlign: 'right' }}>1</Text><Text style={s.num}>{i.amount}</Text><Text style={s.num}>{i.amount}</Text></View>
        <View style={[s.row, { fontSize: 8.4 }]}>
          <View style={{ flex: 1, paddingRight: 9 * MM }}>
            <Label>Payment terms</Label>
            <Text>{i.paid ? `Paid on ${i.paid}. Thank you.` : open ? `Payment is due by ${i.due}. Please use the invoice number as your payment reference.` : 'This invoice was cancelled. There is nothing to pay.'}</Text>
            <Text style={[s.note, { marginTop: 1.5 * MM }]}>No VAT is charged: Takeaway Pro is not registered for VAT.</Text>
            {open && <View style={{ marginTop: 5 * MM }}><Label>Pay by EFT</Label>
              {i.bank.length ? <><View style={s.apart}><View style={{ width: 66 * MM }}>{[...i.bank, ['Reference', i.number]].map(([k, v]) => <View key={k} style={[s.row, { marginBottom: 1.5 }]}><Text style={{ width: 26 * MM, color: muted }}>{k}</Text><Text style={{ flex: 1, fontWeight: k === 'Reference' ? 700 : 400 }}>{v}</Text></View>)}</View>
                <View style={{ alignItems: 'center' }}><Qr text={copy} size={20 * MM} light /><Text style={[s.note, { marginTop: 3 }]}>Scan to copy</Text></View></View>
                <Text style={[s.note, { marginTop: 1.5 * MM }]}>Takeaway Pro will never ask you to pay into a different account by email or message. If in doubt, call {COMPANY.phone}.</Text></>
                : <Text>Please contact {COMPANY.phone} for our banking details, and use {i.number} as your payment reference.</Text>}</View>}
          </View>
          <View style={{ width: 78 * MM }}>
            <View style={[s.apart, { fontSize: 8.8, marginBottom: 3.5 * MM }]}><Text>Subtotal</Text><Text>{i.amount}</Text></View>
            <View style={[s.apart, { ...head, fontSize: 9.2, borderTopWidth: 1, borderTopColor: ink, paddingTop: 2.4 * MM, marginBottom: 3.5 * MM }]}><Text>Total</Text><Text>{i.amount}</Text></View>
            {i.paid && <View style={[s.apart, { fontSize: 8.8, marginBottom: 3.5 * MM }]}><Text>Payment received</Text><Text>{`\u2212${i.amount}`}</Text></View>}
            <View style={[s.apart, { alignItems: 'center', backgroundColor: green, color: '#fff', borderRadius: 2.5 * MM, paddingVertical: 3.5 * MM, paddingHorizontal: 5 * MM }]}><Text style={{ ...head, fontSize: 7.6, color: pale, letterSpacing: 0.6 }}>OUTSTANDING</Text><Text style={{ ...heavy, fontSize: 15, lineHeight: 1.2 }}>{owed}</Text></View>
            <View style={[s.row, { alignItems: 'center', borderWidth: 0.9, borderColor: line, borderRadius: 2.5 * MM, padding: 3.5 * MM, marginTop: 3.5 * MM }]}><Qr text={i.link} size={20 * MM} /><View style={{ flex: 1, paddingLeft: 4 * MM }}><Text style={{ ...head, fontSize: 8.8 }}>Your plan page</Text><Text style={s.note}>{`Scan and sign in to ${i.card && open ? 'pay by card or ' : ''}see your invoices.`}</Text><Text style={{ fontSize: 7.4, fontWeight: 500, color: leaf, marginTop: 1 * MM }}>{i.link.replace('https://', '')}</Text></View></View>
          </View>
        </View>
        <View style={[s.apart, { borderTopWidth: 0.75, borderTopColor: line, marginTop: 7 * MM, paddingTop: 4 * MM, fontSize: 8.2, color: muted }]}><Text><Text style={{ ...head, color: ink }}>Thank you for choosing Takeaway Pro.</Text></Text><Text>{COMPANY.site}</Text></View>
        <View fixed style={[s.apart, { position: 'absolute', bottom: 9 * MM, left: 16 * MM, right: 16 * MM, fontSize: 7.5, color: muted }]}><Text>Takeaway Pro · Invoice {i.number}</Text><Text>Page 1 of 1</Text></View>
      </Page>
    </Document>,
  );
}
