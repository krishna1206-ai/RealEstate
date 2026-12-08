import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError, apiDeleteListing, apiMyListings } from '../src/api';
import Photo from '../src/components/Photo';
import { Btn, Empty, Page, Wrap } from '../src/components/ui';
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

/** The listings you have added, with their review status. Edit or delete them here. */
export default function MyListings() {
  const router = useRouter();
  const { user, token, demo, refresh } = useStore();
  const [items, setItems] = useState<Property[]>([]);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!token || demo) { setBusy(false); return; }
    setBusy(true); setErr('');
    try { setItems(await apiMyListings(token)); }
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
                  <Text style={st.meta}>Added {nice(p.added)}</Text>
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
});
