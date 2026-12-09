import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError, apiDeleteListing, apiMyLeads, apiMyLeadStatus, apiMyListings, LEAD_STATUSES, OwnerLead } from '../src/api';
import Photo from '../src/components/Photo';
import { Btn, Chip, Chips, Empty, Page, Wrap } from '../src/components/ui';
import { openUrl } from '../src/contact';
import { Property, stockPhoto } from '../src/data';
import { nice, placeTxt, priceRange } from '../src/match';
import { ask, notify } from '../src/notify';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

const LABEL: Record<string, [string, string]> = {
  published: ['Live', C.ok],
  pending: ['Waiting for review', C.amber],
  rejected: ['Not approved', C.red],
};

const digits = (p: string) => p.replace(/\D/g, '');

/** The listings you have added, with their review status and the enquiries and site visits buyers sent for them. */
export default function MyListings() {
  const router = useRouter();
  const { user, token, demo, refresh } = useStore();
  const [items, setItems] = useState<Property[]>([]);
  const [leads, setLeads] = useState<OwnerLead[]>([]);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!token || demo) { setBusy(false); return; }
    setBusy(true); setErr('');
    try {
      const [mine, l] = await Promise.all([apiMyListings(token), apiMyLeads(token)]);
      setItems(mine);
      setLeads(l);
    }
    catch (e) { setErr(e instanceof ApiError && e.noServer ? 'Your listings are not available in this version of the app.' : e instanceof Error ? e.message : 'Could not load your listings.'); }
    finally { setBusy(false); }
  }, [token, demo]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const remove = (p: Property) => ask('Delete this listing?', `${p.name} will be removed from the app. This cannot be undone.`, 'Delete', async () => {
    if (!token) return;
    try {
      await apiDeleteListing(token, p.id);
      setItems(xs => xs.filter(x => x.id !== p.id));
      refresh();
    } catch (e) { notify('Could not delete', e instanceof Error ? e.message : 'Please try again.'); }
  });

  const setStatus = async (l: OwnerLead, status: string) => {
    if (!token) return;
    try {
      await apiMyLeadStatus(token, l.id, status);
      setLeads(xs => xs.map(x => (x.id === l.id ? { ...x, status } : x)));
    } catch (e) { notify('Could not update', e instanceof Error ? e.message : 'Please try again.'); }
  };
  const count = (id: number) => leads.filter(l => l.pid === id).length;

  if (!user || !token) {
    return (
      <Page>
        <Stack.Screen options={{ title: 'My listings' }} />
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>Sign in to see the listings you have added.</Empty>
          <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { next: '/my-listings' } })} style={{ alignSelf: 'flex-start', marginTop: 16 }} />
        </Wrap>
      </Page>
    );
  }

  return (
    <Page>
      <Stack.Screen options={{ title: 'My listings' }} />
      <Wrap style={{ paddingTop: 20, paddingBottom: 40 }}>
        <View style={st.head}>
          <Text style={st.h1}>My listings</Text>
          <Btn small title="Add Listing" icon="add" onPress={() => router.push('/property-submit-front')} />
        </View>
        {demo ? <Empty>Demo mode: listings added on this device are in the admin panel.</Empty> : null}
        {err ? <Text style={st.err}>{err}</Text> : null}
        {busy && !items.length ? <ActivityIndicator color={C.red} style={{ marginTop: 20 }} /> : null}
        {!busy && !err && !demo && !items.length ? <Empty>You have not added a listing yet.</Empty> : null}
        {leads.length ? (
          <>
            <Text style={st.h2}>Enquiries and site visits ({leads.length})</Text>
            <Text style={st.note}>Buyers who asked about your listings. These come only to you, so please call them back.</Text>
            <View style={st.grid}>
              {leads.map(l => (
                <View key={l.id} style={st.card}>
                  <View style={st.rowBetween}>
                    <Text style={[st.status, { marginTop: 0, color: l.kind === 'Site visit' ? C.red : C.mute }]}>{l.kind}</Text>
                    <Text style={st.meta}>{nice(l.at)}</Text>
                  </View>
                  <Text style={st.name}>{l.name}</Text>
                  <Pressable onPress={() => l.pid && router.push(`/properties/${l.pid}`)}><Text style={[st.meta, { color: C.red }]} numberOfLines={1}>{l.listing}</Text></Pressable>
                  {l.kind === 'Site visit' ? <Text style={[st.meta, { color: C.ink }]}>Visit: {l.day}, {l.time}</Text>
                    : l.day && l.day !== 'Any day' ? <Text style={st.meta}>Call on: {l.day}</Text> : null}
                  {l.msg ? <Text style={[st.meta, { color: C.ink }]}>“{l.msg}”</Text> : null}
                  <View style={st.row}>
                    <Btn small title={l.phone} icon="call-outline" onPress={() => Linking.openURL(`tel:${digits(l.phone)}`).catch(() => {})} style={{ flex: 1 }} />
                    <Pressable onPress={() => openUrl(`https://wa.me/${digits(l.phone).length === 10 ? '91' + digits(l.phone) : digits(l.phone)}`)} style={st.wa} accessibilityLabel="WhatsApp">
                      <Ionicons name="logo-whatsapp" size={18} color={C.ok} />
                    </Pressable>
                  </View>
                  <Chips>{LEAD_STATUSES.map(s => <Chip key={s} label={s} on={l.status === s} onPress={() => setStatus(l, s)} />)}</Chips>
                </View>
              ))}
            </View>
            <Text style={st.h2}>Your listings</Text>
          </>
        ) : null}
        <View style={st.grid}>
          {items.map(p => {
            const [label, color] = LABEL[p.review ?? 'pending'] ?? LABEL.pending;
            return (
              <View key={p.id} style={st.card}>
                <Pressable onPress={() => router.push(`/properties/${p.id}`)}>
                  <Photo uri={p.img} fallback={[p.imgAlt, stockPhoto(p.type)]} style={st.img} />
                  <Text style={[st.status, { color }]}>{label}</Text>
                  <Text style={st.name}>{p.name}</Text>
                  <Text style={st.meta}>{placeTxt(p)} · {priceRange(p)}</Text>
                  <Text style={st.meta}>Added {nice(p.added)}{count(p.id) ? ` · ${count(p.id)} enquir${count(p.id) === 1 ? 'y' : 'ies'}` : ''}</Text>
                </Pressable>
                <View style={st.row}>
                  <Btn small kind="outline" title="Edit" icon="create-outline" onPress={() => router.push({ pathname: '/property-submit-front', params: { id: String(p.id) } })} style={{ flex: 1 }} />
                  <Btn small kind="outline" title="Delete" icon="trash-outline" onPress={() => remove(p)} style={{ flex: 1 }} />
                </View>
              </View>
            );
          })}
        </View>
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' },
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink },
  err: { color: C.red, fontFamily: F.m, fontSize: 14, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexGrow: 1, flexBasis: 300, maxWidth: 460, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 12, backgroundColor: C.bg },
  img: { width: '100%', height: 150, borderRadius: 4, backgroundColor: C.soft },
  status: { fontSize: 12, fontFamily: F.b, textTransform: 'uppercase', marginTop: 10 },
  name: { fontSize: 16, fontFamily: F.b, color: C.ink, marginTop: 2 },
  meta: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 4 },
  row: { flexDirection: 'row', gap: 8, marginTop: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h2: { fontSize: 18, fontFamily: F.b, color: C.ink, marginTop: 8, marginBottom: 4 },
  note: { fontSize: 13, fontFamily: F.r, color: C.text, marginBottom: 12 },
  wa: { width: 40, borderWidth: 1, borderColor: C.line, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
});
