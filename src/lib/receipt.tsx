import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { db, withTenant } from './db';
import { clock, longDate, orderNo, rand } from './format';

const s = StyleSheet.create({
  page: { padding: 28, fontSize: 10.5, fontFamily: 'Helvetica', color: '#15211d' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 5 },
  rule: { borderTopWidth: 1.2, borderTopStyle: 'dashed', borderTopColor: '#6f7c81', marginVertical: 11 },
  bold: { fontFamily: 'Helvetica-Bold' },
  small: { fontSize: 9, color: '#46534e' },
});
// The built-in PDF font has no true minus sign or narrow space.
const r = (c: number) => rand(c).replace('−', '-').replace(/\u00a0/g, ' ');
const Row = ({ a, b, strong }: { a: string; b: string; strong?: boolean }) => (
  <View style={[s.row, strong ? s.bold : {}]}><Text style={{ flex: 1 }}>{a}</Text><Text>{b}</Text></View>
);

export async function receiptPdf(tenantId: string, token: string): Promise<Buffer | null> {
  const [t, o] = await Promise.all([
    db.tenant.findUniqueOrThrow({ where: { id: tenantId } }),
    withTenant(tenantId, (tx) => tx.order.findUnique({ where: { token }, include: { items: true, payment: true } })),
  ]);
  if (!o?.paidAt) return null;
  const refunded = o.payment?.status === 'REFUNDED' || o.payment?.status === 'REFUND_PENDING';
  return renderToBuffer(
    <Document title={`Receipt ${orderNo(o.number)}, ${t.name}`} author={t.name} language="en-ZA">
      <Page size="A5" style={s.page}>
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={[s.bold, { fontSize: 18, marginBottom: 6 }]}>{t.name}</Text>
            <Text style={s.small}>{t.address}</Text>
            <Text style={s.small}>{t.phone}  {t.email}</Text>
            {t.vatNumber ? <Text style={s.small}>VAT number {t.vatNumber}</Text> : null}
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[s.bold, { fontSize: 18, marginBottom: 6 }]}>No. {orderNo(o.number)}</Text>
            <Text style={s.small}>{longDate(o.paidAt)}, {clock(o.paidAt)}</Text>
          </View>
        </View>
        <View style={s.rule} />
        <Text style={{ marginBottom: 3 }}>{t.vatNumber ? 'Tax invoice' : 'Receipt'} for {o.name}</Text>
        <Text style={s.small}>{o.type === 'DELIVERY' ? `Delivery to ${o.address}, ${o.zoneName}` : 'Collection'}</Text>
        <View style={s.rule} />
        {o.items.map((i) => (
          <View key={i.id} wrap={false} style={{ marginBottom: 3 }}>
            <Row a={`${i.qty} x ${i.name}`} b={r(i.lineCents)} />
            {(i.options as { name: string }[]).length ? <Text style={[s.small, { marginTop: -3, marginBottom: 4 }]}>{(i.options as { name: string }[]).map((x) => x.name).join(', ')}</Text> : null}
          </View>
        ))}
        <View style={s.rule} />
        <Row a="Meals" b={r(o.subtotalCents)} />
        {o.freeMealCents ? <Row a="Free meal" b={r(-o.freeMealCents)} /> : null}
        {o.discountCents ? <Row a={`Voucher ${o.voucherCode}`} b={r(-o.discountCents)} /> : null}
        {o.loyaltyCents ? <Row a={`${o.pointsRedeemed} points`} b={r(-o.loyaltyCents)} /> : null}
        {o.type === 'DELIVERY' ? <Row a="Delivery" b={r(o.deliveryCents)} /> : null}
        <View style={{ height: 6 }} />
        <View style={[s.row, s.bold, { fontSize: 15 }]}><Text>Total paid</Text><Text>{r(o.totalCents)}</Text></View>
        {t.vatNumber ? <Row a={`VAT at ${t.vatRateBp / 100}%, included`} b={r(o.vatCents)} /> : null}
        {refunded ? <Text style={[s.bold, { marginTop: 10 }]}>This order was declined and {o.payment!.status === 'REFUNDED' ? 'has been' : 'is being'} refunded.</Text> : null}
        <Text style={[s.small, { marginTop: 16 }]}>Payment reference {o.payment?.reference}</Text>
      </Page>
    </Document>,
  );
}
