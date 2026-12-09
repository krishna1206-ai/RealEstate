import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { apiForgot, apiReset } from '../src/api';
import { Btn, Field, Note, Page, Wrap } from '../src/components/ui';
import { callUs } from '../src/contact';
import { COMPANY } from '../src/data';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

/** Forgot password: 1) username or email -> a code is emailed, 2) code and new password -> signed in. */
export default function ForgotPassword() {
  const router = useRouter();
  const { login: given } = useLocalSearchParams<{ login?: string }>();
  const { signIn } = useStore();
  const [step, setStep] = useState<1 | 2>(1);
  const [login, setLogin] = useState(given ?? '');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [minutes, setMinutes] = useState(15);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setErr(''); setSent('');
    if (!login.trim()) return setErr('Enter your username or email.');
    setBusy(true);
    try {
      const r = await apiForgot(login.trim());
      setMinutes(r.minutes);
      setStep(2);
      setSent(`If an account matches, we have emailed a 6-digit code to its email address. It works for ${r.minutes} minutes.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send the code. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setErr('');
    if (code.replace(/\D/g, '').length !== 6) return setErr('Enter the 6-digit code from the email.');
    if (pw.length < 8) return setErr('The new password needs at least 8 characters.');
    if (pw !== again) return setErr('The two passwords do not match.');
    setBusy(true);
    try {
      const session = await apiReset(login.trim(), code, pw);
      signIn(session);
      router.replace(session.user.staff ? '/admin' : '/account');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not reset the password. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Page>
        <Stack.Screen options={{ title: 'Forgot password' }} />
        <Wrap style={{ paddingTop: 24, paddingBottom: 40, maxWidth: 460 }}>
          <Text style={st.h1}>Reset your password</Text>
          <Text style={st.sub}>
            {step === 1 ? 'Enter your username or email. We will email you a code to set a new password.'
              : 'Enter the code from the email and choose a new password.'}
          </Text>

          {step === 1 ? (
            <>
              <Field label="Username or email" value={login} onChangeText={t => { setLogin(t); setErr(''); }}
                autoCapitalize="none" autoCorrect={false} autoComplete="username" keyboardType="email-address" onSubmitEditing={send} />
              {err ? <Text style={st.err}>{err}</Text> : null}
              <Btn title={busy ? 'Sending…' : 'Email me a code'} onPress={send} disabled={busy} style={{ marginTop: 18 }} />
            </>
          ) : (
            <>
              {sent ? (
                <View style={st.sent}>
                  <Ionicons name="mail-outline" size={20} color={C.ok} />
                  <Text style={st.sentTxt}>{sent}</Text>
                </View>
              ) : null}
              <Field label="6-digit code" value={code} onChangeText={t => { setCode(t.replace(/\D/g, '').slice(0, 6)); setErr(''); }}
                keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} />
              <Field label="New password" unit="at least 8 characters" value={pw} onChangeText={t => { setPw(t); setErr(''); }}
                secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" />
              <Field label="New password again" value={again} onChangeText={t => { setAgain(t); setErr(''); }}
                secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" onSubmitEditing={reset} />
              {err ? <Text style={st.err}>{err}</Text> : null}
              <Btn title={busy ? 'Saving…' : 'Set new password and log in'} onPress={reset} disabled={busy} style={{ marginTop: 18 }} />
              <Pressable onPress={() => { setStep(1); setCode(''); setErr(''); setSent(''); }} style={{ marginTop: 14 }}>
                <Text style={st.link}>No email after a few minutes? Check spam, or send a new code</Text>
              </Pressable>
            </>
          )}

          <Note>
            Can&apos;t reach your email? Call us on {COMPANY.phone} and we will help you get back in.
            {step === 2 ? ` The code expires after ${minutes} minutes.` : ''}
          </Note>
          <Pressable onPress={callUs} style={{ marginTop: 8 }}><Text style={st.link}>Call {COMPANY.phone}</Text></Pressable>
        </Wrap>
      </Page>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink },
  sub: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 4, marginBottom: 6, lineHeight: 22 },
  err: { color: C.red, fontFamily: F.m, fontSize: 14, marginTop: 12 },
  link: { color: C.red, fontFamily: F.m, fontSize: 14 },
  sent: { flexDirection: 'row', gap: 10, marginTop: 12, padding: 12, borderRadius: 6, borderWidth: 1, borderColor: '#bfe3d0', backgroundColor: '#f1faf5' },
  sentTxt: { flex: 1, fontSize: 14, fontFamily: F.r, color: C.ink, lineHeight: 20 },
});
