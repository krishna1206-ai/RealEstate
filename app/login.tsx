import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Btn, Field, Note, Page, Wrap } from '../src/components/ui';
import { openUrl } from '../src/contact';
import { COMPANY } from '../src/data';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

export default function Login() {
  const router = useRouter();
  const { next, back } = useLocalSearchParams<{ next?: string; back?: string }>();
  const { login } = useStore();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // back=1: return to the page that asked (such as a filled-in Add Listing form), even for staff.
  const done = (staff: boolean) => (back && router.canGoBack() ? router.back() : staff ? router.replace('/admin') : next ? router.replace(next as never) : router.canGoBack() ? router.back() : router.replace('/account'));
  const submit = async () => {
    if (!id.trim() || !pw) { setErr('Enter your username or email and password.'); return; }
    setBusy(true);
    const r = await login(id, pw);
    setBusy(false);
    if (r.error) setErr(r.error); else done(!!r.user?.staff);
  };

  return (
    <Page>
      <Wrap style={{ paddingTop: 24, maxWidth: 460 }}>
        <Text style={st.h1}>Sign into your account</Text>
        <Field label="Username or email" value={id} onChangeText={t => { setId(t); setErr(''); }} autoCapitalize="none" autoCorrect={false} autoComplete="username" />
        <Field label="Password" value={pw} onChangeText={t => { setPw(t); setErr(''); }} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="password" onSubmitEditing={submit} />
        {err ? <Text style={st.err}>{err}</Text> : null}
        <Btn title={busy ? 'Signing in…' : 'Login'} onPress={submit} disabled={busy} style={{ marginTop: 18 }} />
        <View style={st.links}>
          <Pressable onPress={() => openUrl(`${COMPANY.website}/wp-login.php?action=lostpassword`)}>
            <Text style={st.link}>Forgot password?</Text>
          </Pressable>
          <Pressable onPress={() => router.replace({ pathname: '/register', params: next ? { next } : {} })}>
            <Text style={st.link}>Register here!</Text>
          </Pressable>
        </View>
        <Note>Use the same account as on indiaresidential.com.</Note>
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  h1: { fontSize: 24, fontFamily: F.b, color: C.ink },
  err: { color: C.red, fontFamily: F.m, fontSize: 14, marginTop: 10 },
  links: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: C.red, fontFamily: F.m, fontSize: 14, paddingVertical: 6 },
});
