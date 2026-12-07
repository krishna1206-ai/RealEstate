import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { emi, inr, money } from '../match';
import { C, F } from '../theme';
import { Field } from './ui';

const num = (t: string) => +t.replace(/[^\d.]/g, '') || 0;

/** Home-loan EMI calculator; starts at 80% of the given price. */
export default function Emi({ price }: { price: number }) {
  const [loan, setLoan] = useState(String(Math.round((price * 0.8) / 1e5)));
  const [rate, setRate] = useState('8.5');
  const [years, setYears] = useState('20');
  useEffect(() => setLoan(String(Math.round((price * 0.8) / 1e5))), [price]);

  const P = num(loan) * 1e5, n = num(years);
  const m = emi(P, num(rate), n);
  const total = m * n * 12;
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Field label="Loan amount" unit="₹ lakh" keyboardType="decimal-pad" value={loan} onChangeText={setLoan} />
        <Field label="Interest rate" unit="% a year" keyboardType="decimal-pad" value={rate} onChangeText={setRate} />
        <Field label="Tenure" unit="years" keyboardType="number-pad" value={years} onChangeText={setYears} />
      </View>
      <View style={st.out}>
        <View style={st.cell}><Text style={st.k}>Monthly EMI</Text><Text style={[st.v, { color: C.red }]}>₹{inr(m)}</Text></View>
        <View style={st.cell}><Text style={st.k}>Total interest</Text><Text style={st.v}>{money(Math.max(0, total - P))}</Text></View>
        <View style={st.cell}><Text style={st.k}>Total payable</Text><Text style={st.v}>{money(total)}</Text></View>
      </View>
      <Text style={st.note}>Estimate only. Banks usually lend up to 75 to 90% of the property value; your rate depends on the lender and your credit profile.</Text>
    </View>
  );
}

const st = StyleSheet.create({
  out: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  cell: { flexGrow: 1, flexBasis: 140, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 4, padding: 12 },
  k: { fontSize: 13, fontFamily: F.r, color: C.mute },
  v: { fontSize: 20, fontFamily: F.b, color: C.ink, marginTop: 2 },
  note: { fontSize: 13, fontFamily: F.r, color: C.mute, marginTop: 10, lineHeight: 19 },
});
