import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { apiDeleteMe, apiUpdateMe } from '../src/api';
import { ask, notify } from '../src/notify';
import { Btn, Empty, Field, Note, Page, Panel, Wrap } from '../src/components/ui';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

type Msg = { ok: boolean; text: string } | null;

/** Edit your name, email and mobile, and change your password. */
export default function Profile() {
  const router = useRouter();
  const { user, token, demo, state, setUser, logout, refresh } = useStore();
  const weak = !!state.session?.weak;

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [mobile, setMobile] = useState(user?.mobile ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<Msg>(null);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [changing, setChanging] = useState(false);
  const [pw, setPw] = useState<Msg>(null);

  const [delPw, setDelPw] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [del, setDel] = useState<Msg>(null);

  // Pick up details refreshed from the server after the page opened.
  useEffect(() => {
    if (!user) return;
    setName(user.name); setEmail(user.email); setMobile(user.mobile);
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user || !token) {
    return (
      <Page>
        <Stack.Screen options={{ title: 'My profile' }} />
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>Sign in to edit your profile.</Empty>
          <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { next: '/profile' } })} style={{ alignSelf: 'flex-start', marginTop: 16 }} />
        </Wrap>
      </Page>
    );
  }
  if (demo) {
    return (
      <Page>
        <Stack.Screen options={{ title: 'My profile' }} />
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>The demo admin account cannot be changed. Profiles and passwords are kept on the server, so this works once the app is connected to it.</Empty>
        </Wrap>
      </Page>
    );
  }

  const changed = name.trim() !== user.name || email.trim().toLowerCase() !== user.email || mobile.trim() !== user.mobile;

  const save = async () => {
    setSaved(null);
    if (!name.trim()) return setSaved({ ok: false, text: 'Enter your name.' });
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setSaved({ ok: false, text: 'Enter a valid email address.' });
    if (mobile.replace(/\D/g, '').length < 10) return setSaved({ ok: false, text: 'Enter a 10-digit mobile number.' });
    setSaving(true);
    try {
      const u = await apiUpdateMe(token, { name: name.trim(), email: email.trim(), mobile: mobile.trim() });
      setUser(u);
      setSaved({ ok: true, text: 'Your details are saved.' });
    } catch (e) {
      setSaved({ ok: false, text: e instanceof Error ? e.message : 'Could not save. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const change = async () => {
    setPw(null);
    if (!current) return setPw({ ok: false, text: 'Enter your current password.' });
    if (next.length < 8) return setPw({ ok: false, text: 'The new password needs at least 8 characters.' });
    if (next !== again) return setPw({ ok: false, text: 'The two new passwords do not match.' });
    setChanging(true);
    try {
      const u = await apiUpdateMe(token, { password: current, newPassword: next });
      setUser(u, { weak: false });
      setCurrent(''); setNext(''); setAgain('');
      setPw({ ok: true, text: 'Your password is changed. Use the new one next time you sign in.' });
    } catch (e) {
      setPw({ ok: false, text: e instanceof Error ? e.message : 'Could not change the password. Please try again.' });
    } finally {
      setChanging(false);
    }
  };

  const remove = () => {
    setDel(null);
    if (!delPw) return setDel({ ok: false, text: 'Enter your password to confirm.' });
    ask('Delete your account?', 'Your account, your listings and their enquiries are deleted for good. This cannot be undone.', 'Delete', async () => {
      setDeleting(true);
      try {
        await apiDeleteMe(token, delPw);
        logout();
        refresh();
        router.replace('/');
        notify('Account deleted', 'Your account and your listings have been deleted.');
      } catch (e) {
        setDel({ ok: false, text: e instanceof Error ? e.message : 'Could not delete the account. Please try again.' });
      } finally {
        setDeleting(false);
      }
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Page>
        <Stack.Screen options={{ title: 'My profile' }} />
        <Wrap style={{ paddingTop: 24, paddingBottom: 40, maxWidth: 640 }}>
          <Text style={st.h1}>My profile</Text>
          <Text style={st.sub}>Signed in as @{user.username}{user.staff ? (user.admin ? ' · Administrator' : ' · Staff') : ` · ${user.role}`}</Text>

          {weak ? (
            <View style={st.warn}>
              <Ionicons name="warning-outline" size={20} color={C.amber} />
              <Text style={st.warnTxt}>Your password is easy to guess. Please change it below{user.admin ? ', because this account can manage everything in the admin panel' : ''}.</Text>
            </View>
          ) : null}

          <Panel style={{ marginTop: 18 }}>
            <Text style={st.h2}>Your details</Text>
            <Field label="Name" value={name} onChangeText={t => { setName(t); setSaved(null); }} autoComplete="name" />
            <Field label="Email" value={email} onChangeText={t => { setEmail(t); setSaved(null); }} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
            <Field label="Mobile" value={mobile} onChangeText={t => { setMobile(t); setSaved(null); }} keyboardType="phone-pad" autoComplete="tel" />
            <Note>Your username, @{user.username}, cannot be changed.</Note>
            {saved ? <Result msg={saved} /> : null}
            <Btn title={saving ? 'Saving…' : 'Save changes'} onPress={save} disabled={saving || !changed} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
          </Panel>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Change password</Text>
            <Field label="Current password" value={current} onChangeText={t => { setCurrent(t); setPw(null); }} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" />
            <Field label="New password" unit="at least 8 characters" value={next} onChangeText={t => { setNext(t); setPw(null); }} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" />
            <Field label="New password again" value={again} onChangeText={t => { setAgain(t); setPw(null); }} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" />
            {pw ? <Result msg={pw} /> : null}
            <Btn title={changing ? 'Changing…' : 'Change password'} onPress={change} disabled={changing} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
          </Panel>

          <Panel style={{ marginTop: 16, borderColor: '#f5c2ca' }}>
            <Text style={st.h2}>Delete my account</Text>
            <Text style={[st.sub, { marginTop: 6, lineHeight: 20 }]}>
              This permanently deletes your account, the listings you added with their photos, the enquiries and site visits buyers sent
              for them, the requirements and enquiries you sent, and your notifications. It cannot be undone.
            </Text>
            <Field label="Your password" value={delPw} onChangeText={t => { setDelPw(t); setDel(null); }} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" />
            {del ? <Result msg={del} /> : null}
            <Btn kind="outline" icon="trash-outline" title={deleting ? 'Deleting…' : 'Delete my account'} onPress={remove} disabled={deleting} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
          </Panel>
        </Wrap>
      </Page>
    </KeyboardAvoidingView>
  );
}

function Result({ msg }: { msg: { ok: boolean; text: string } }) {
  return (
    <View style={[st.result, { borderColor: msg.ok ? '#bfe3d0' : '#f5c2ca', backgroundColor: msg.ok ? '#f1faf5' : '#fdf0f2' }]} accessibilityLiveRegion="polite">
      <Ionicons name={msg.ok ? 'checkmark-circle' : 'alert-circle'} size={18} color={msg.ok ? C.ok : C.red} />
      <Text style={st.resultTxt}>{msg.text}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink },
  h2: { fontSize: 17, fontFamily: F.b, color: C.ink },
  sub: { fontSize: 14, fontFamily: F.r, color: C.text, marginTop: 2 },
  warn: { flexDirection: 'row', gap: 10, marginTop: 16, padding: 12, borderRadius: 6, borderWidth: 1, borderColor: '#f0d49a', backgroundColor: '#fff8e6' },
  warnTxt: { flex: 1, fontSize: 14, fontFamily: F.r, color: C.ink, lineHeight: 20 },
  result: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, padding: 10, borderRadius: 6, borderWidth: 1 },
  resultTxt: { flex: 1, fontSize: 14, fontFamily: F.m, color: C.ink },});
