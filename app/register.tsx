import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Btn, Check, Field, Note, Page, Select, Wrap } from '../src/components/ui';
import { Role } from '../src/data';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

export default function Register() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { register } = useStore();
  const [f, setF] = useState({ username: '', email: '', mobile: '', password: '', retype: '', role: 'Buyer' as Role, terms: false });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof f>) => { setF(x => ({ ...x, ...p })); setErr(''); };

  const submit = async () => {
    if (f.username.trim().length < 3) return setErr('Username needs at least 3 characters.');
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setErr('Enter a valid email address.');
    if (f.mobile.replace(/\D/g, '').length < 10) return setErr('Enter a 10-digit mobile number.');
    if (f.password.length < 8) return setErr('Password needs at least 8 characters.');
    if (f.password !== f.retype) return setErr('The two passwords do not match.');
    if (!f.terms) return setErr('Please accept the terms of use and privacy policy.');
    setBusy(true);
    const e = await register({ username: f.username, email: f.email, mobile: f.mobile, role: f.role, password: f.password });
    setBusy(false);
    if (e) return setErr(e);
    if (next) router.replace(next as never); else if (router.canGoBack()) router.back(); else router.replace('/account');
  };

  return (
    <Page>
      <Wrap style={{ paddingTop: 24, paddingBottom: 40, maxWidth: 460 }}>
        <Text style={st.h1}>Create an account</Text>
        <Field label="Username" value={f.username} onChangeText={t => set({ username: t })} autoCapitalize="none" autoComplete="username" />
        <Field label="Email" value={f.email} onChangeText={t => set({ email: t })} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label="Mobile number" value={f.mobile} onChangeText={t => set({ mobile: t })} keyboardType="phone-pad" autoComplete="tel" />
        <Field label="Password" value={f.password} onChangeText={t => set({ password: t })} secureTextEntry autoComplete="new-password" />
        <Field label="Retype password" value={f.retype} onChangeText={t => set({ retype: t })} secureTextEntry autoComplete="new-password" />
        <Select<Role> label="User type" value={f.role} onChange={v => set({ role: v })}
          options={[{ v: 'Buyer', label: 'Buyer' }, { v: 'Owner', label: 'Property owner' }, { v: 'Agent', label: 'Agent' }, { v: 'Builder', label: 'Builder / developer' }]} />
        <Check label="I agree with the terms of use and privacy policy" on={f.terms} onPress={() => set({ terms: !f.terms })} />
        <Text style={st.legal}>
          Read the <Text style={st.link} onPress={() => router.push('/terms')}>terms of use</Text> and the <Text style={st.link} onPress={() => router.push('/privacy-policy')}>privacy policy</Text>.
        </Text>
        {err ? <Text style={st.err}>{err}</Text> : null}
        <Btn title={busy ? 'Creating account…' : 'Register'} onPress={submit} disabled={busy} style={{ marginTop: 18 }} />
        <Pressable onPress={() => router.replace({ pathname: '/login', params: next ? { next } : {} })} style={{ marginTop: 14 }}>
          <Text style={st.link}>Already registered? Log in</Text>
        </Pressable>
        <Note>Your account is kept on India Residential's server, so you can sign in to the app on any phone.</Note>
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  legal: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 6 },
  h1: { fontSize: 24, fontFamily: F.b, color: C.ink },
  err: { color: C.red, fontFamily: F.m, fontSize: 14, marginTop: 10 },
  link: { color: C.red, fontFamily: F.m, fontSize: 14 },
});
