import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text } from 'react-native';
import Done from '../../src/components/Done';
import { Btn, Chip, ChipRow, Field, Label, Note, Page, Wrap } from '../../src/components/ui';
import { sendForm } from '../../src/deliver';
import { nextDays, placeTxt, priceRange, propRef } from '../../src/match';
import { notify } from '../../src/notify';
import { Sent, useStore } from '../../src/store';
import { C, F } from '../../src/theme';

export default function Enquiry() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { byId, draft, addEnq, user } = useStore();
  const p = byId(Number(id));
  const days = ['Any day', ...nextDays(6)];
  const [name, setName] = useState(draft.name || user?.name || '');
  const [phone, setPhone] = useState(draft.phone || user?.mobile || '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [day, setDay] = useState(days[0]);
  const pitch = p ? `I'm interested in ${p.name}. Ref ${propRef(p)}.` : '';
  const [msg, setMsg] = useState(pitch);
  // Opened from a link before listings load: fill in the message when the listing arrives.
  useEffect(() => { if (pitch) setMsg(m => m || pitch); }, [pitch]);
  // Once sent, the form is replaced by a confirmation on this page.
  const [done, setDone] = useState<{ state: Sent; phone: string; day: string; wa: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!name.trim() || phone.replace(/\D/g, '').length < 10) {
      notify('Check your details', 'Enter your name and a 10-digit mobile number.');
      return;
    }
    if (busy) return;
    const text = msg.trim() || pitch;
    setBusy(true);
    const r = await sendForm(() => addEnq({ kind: 'Enquiry', name: name.trim(), phone: phone.trim(), email: email.trim(), pid: p ? p.id : Number(id) || null, day, msg: text }));
    setBusy(false);
    if (r) setDone({ state: r, phone: phone.trim(), day, wa: `${text} ${name.trim()}, ${phone.trim()}` });
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace(p ? `/properties/${p.id}` : '/'));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page>
        <Wrap style={{ paddingTop: 20, paddingBottom: 40, maxWidth: 560 }}>
          {p ? (
            <>
              <Text style={st.name}>{p.name}</Text>
              <Text style={st.meta}>{placeTxt(p)} · {priceRange(p)} · Ref {propRef(p)}</Text>
            </>
          ) : <Text style={st.name}>General enquiry</Text>}
          {done ? (
            <Done state={done.state} title="Message sent" style={{ marginTop: 20 }}
              lines={[`An advisor will call you back on ${done.phone}${done.day !== 'Any day' ? ` on ${done.day}` : ' shortly'}.`]}
              whatsapp={done.wa} again="Send another message" onAgain={() => setDone(null)}>
              <Btn small title={p ? 'Back to the property' : 'Back'} onPress={back} />
            </Done>
          ) : (
            <>
              <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
              <Field label="Your phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
              <Field label="Your email" unit="optional" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
              <Label>When can we call?</Label>
              <ChipRow>{days.map(d => <Chip key={d} label={d} on={day === d} onPress={() => setDay(d)} />)}</ChipRow>
              <Field label="Message" value={msg} onChangeText={setMsg} multiline />
              <Btn title={busy ? 'Sending…' : 'Send message'} onPress={send} disabled={busy} style={{ marginTop: 20 }} />
              <Note>Your message goes to our advisors at India Residential.</Note>
            </>
          )}
        </Wrap>
      </Page>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  name: { fontSize: 22, fontFamily: F.b, color: C.ink },
  meta: { fontSize: 14, fontFamily: F.r, color: C.text, marginTop: 2 },
});
