import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { whatsappUs } from '../contact';
import { Sent } from '../store';
import { C, F } from '../theme';
import { Btn } from './ui';

/**
 * Shown in place of a form once it is sent: a tick, what happens next, and a way to send another.
 * When the server could not be reached it says the form is saved on the phone, and offers WhatsApp meanwhile.
 */
export default function Done({ state, title, lines, whatsapp, again, onAgain, style, children }: {
  state: Sent;
  title: string;
  lines: string[];
  whatsapp: string; // the same request as text, for WhatsApp when it is only queued
  again?: string;
  onAgain?: () => void;
  style?: ViewStyle;
  children?: React.ReactNode; // extra buttons
}) {
  const sent = state === 'sent';
  return (
    <View style={[st.box, !sent && st.boxQueued, style]} accessibilityRole="summary" accessibilityLiveRegion="polite">
      <View style={[st.icon, { backgroundColor: sent ? C.ok : C.amber }]}>
        <Ionicons name={sent ? 'checkmark' : 'time-outline'} size={30} color={C.white} />
      </View>
      <Text style={st.title}>{sent ? title : 'Saved on this phone'}</Text>
      {sent
        ? lines.filter(Boolean).map(l => <Text key={l} style={st.line}>{l}</Text>)
        : <Text style={st.line}>We could not reach our team just now. The app will send it automatically when it can, or you can send it on WhatsApp now.</Text>}
      <View style={st.btns}>
        {!sent && <Btn small title="Send on WhatsApp" icon="logo-whatsapp" onPress={() => whatsappUs(whatsapp)} />}
        {children}
        {onAgain && <Btn small kind="outline" title={again ?? 'Send another'} onPress={onAgain} style={{ backgroundColor: C.bg }} />}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  box: { alignItems: 'center', paddingVertical: 28, paddingHorizontal: 16, borderRadius: 8, borderWidth: 1, borderColor: '#bfe3d0', backgroundColor: '#f1faf5' },
  boxQueued: { borderColor: '#f0d49a', backgroundColor: '#fff8e6' },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  title: { fontSize: 20, fontFamily: F.b, color: C.ink, textAlign: 'center' },
  line: { fontSize: 15, fontFamily: F.r, color: C.text, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  btns: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 18 },
});
