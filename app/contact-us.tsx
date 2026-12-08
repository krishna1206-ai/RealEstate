import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Done from '../src/components/Done';
import { Btn, Field, Panel, Title, Wrap, Page } from '../src/components/ui';
import { callUs, emailUs, openMaps, whatsappUs } from '../src/contact';
import { COMPANY } from '../src/data';
import { sendForm } from '../src/deliver';
import { notify } from '../src/notify';
import { Sent, useStore } from '../src/store';
import { C, F } from '../src/theme';

export default function Contact() {
  const { width } = useWindowDimensions();
  const { addEnq, draft, user } = useStore();
  const [name, setName] = useState(draft.name || user?.name || '');
  const [phone, setPhone] = useState(draft.phone || user?.mobile || '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [subject, setSubject] = useState('');
  const [msg, setMsg] = useState('');
  const wide = width >= 900;
  // Once sent, the form is replaced by a confirmation on this page.
  const [done, setDone] = useState<{ state: Sent; phone: string; wa: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!name.trim() || phone.replace(/\D/g, '').length < 10 || !msg.trim()) {
      notify('Almost there', 'Enter your name, a 10-digit mobile number and a message.');
      return;
    }
    if (busy) return;
    const text = (subject.trim() ? `${subject.trim()}: ` : '') + msg.trim();
    setBusy(true);
    const r = await sendForm(() => addEnq({ kind: 'Contact', name: name.trim(), phone: phone.trim(), email: email.trim(), pid: null, msg: text }));
    setBusy(false);
    if (r) {
      setDone({ state: r, phone: phone.trim(), wa: `${text} ${name.trim()}, ${phone.trim()}` });
      setMsg(''); setSubject('');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Page>
        <Wrap style={{ paddingTop: 24 }}>
          <Title sub="Use the form below to contact us, or reach an advisor directly.">Contact us</Title>
          <View style={[{ gap: 24 }, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <View style={{ flex: 1 }}>
              {done ? (
                <Done state={done.state} title="Thank you, your message is sent"
                  lines={['Your message has reached our team. We usually reply within one working day.', `If we need to, we will call you on ${done.phone}.`]}
                  whatsapp={done.wa} again="Send another message" onAgain={() => setDone(null)} />
              ) : (
                <>
                  <View style={st.row}>
                    <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
                    <Field label="Your phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
                  </View>
                  <View style={st.row}>
                    <Field label="Your email" unit="optional" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
                    <Field label="Subject" unit="optional" value={subject} onChangeText={setSubject} />
                  </View>
                  <Field label="Message" value={msg} onChangeText={setMsg} multiline />
                  <Btn title={busy ? 'Sending…' : 'Send'} onPress={send} disabled={busy} style={{ marginTop: 16, alignSelf: 'flex-start', minWidth: 140 }} />
                </>
              )}
            </View>
            <View style={wide ? { width: 380 } : undefined}>
              {COMPANY.offices.map(o => (
                <Panel key={o.city} style={{ marginBottom: 12 }}>
                  <Text style={st.h3}>{o.city} office</Text>
                  <Text style={st.p}>{o.address}</Text>
                  <Btn title="Get directions" icon="map-outline" kind="outline" small onPress={() => openMaps(o.address)} style={{ alignSelf: 'flex-start', marginTop: 10, backgroundColor: C.bg }} />
                </Panel>
              ))}
              <Panel>
                <View style={st.line}><Ionicons name="call-outline" size={18} color={C.red} /><Text style={st.p}>{COMPANY.phone}</Text></View>
                <View style={st.line}><Ionicons name="mail-outline" size={18} color={C.red} /><Text style={st.p}>{COMPANY.email}</Text></View>
                <View style={st.line}><Ionicons name="logo-whatsapp" size={18} color={C.red} /><Text style={st.p}>WhatsApp +91 63845 53139</Text></View>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <Btn small title="Call" icon="call-outline" onPress={callUs} style={{ flex: 1 }} />
                  <Btn small kind="outline" title="WhatsApp" icon="logo-whatsapp" onPress={() => whatsappUs()} style={{ flex: 1, backgroundColor: C.bg }} />
                  <Btn small kind="outline" title="Email" icon="mail-outline" onPress={() => emailUs()} style={{ flex: 1, backgroundColor: C.bg }} />
                </View>
              </Panel>
            </View>
          </View>
        </Wrap>
      </Page>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  h3: { fontSize: 17, fontFamily: F.b, color: C.ink },
  p: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 2, flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
});
