import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { apiDeleteListing, apiMyListings } from '../api';
import { Property, stockPhoto } from '../data';
import { placeTxt, priceRange } from '../match';
import { ask, notify } from '../notify';
import { useStore } from '../store';
import { C, F } from '../theme';
import Photo from './Photo';
import { Btn } from './ui';

const LABEL: Record<string, [string, string]> = {
  published: ['Live', C.ok],
  pending: ['Waiting for review', C.amber],
  rejected: ['Not approved', C.red],
};
const SHOW = 5;

/** The signed-in person's properties on the Account page, each with Edit and Delete. */
export default function MyProperties() {
  const router = useRouter();
  const { token, demo, refresh } = useStore();
  const [items, setItems] = useState<Property[] | null>(null);
  const [err, setErr] = useState('');

  useFocusEffect(useCallback(() => {
    if (!token || demo) return;
    let live = true;
    apiMyListings(token)
      .then(xs => { if (live) { setItems(xs); setErr(''); } })
      .catch(e => { if (live) setErr(e instanceof Error ? e.message : 'Could not load your properties.'); });
    return () => { live = false; };
  }, [token, demo]));

  if (!token || demo) return null;

  const remove = (p: Property) => ask('Delete this property?', `${p.name} will be removed from the app. This cannot be undone.`, 'Delete', async () => {
    try {
      await apiDeleteListing(token, p.id);
      setItems(xs => (xs ?? []).filter(x => x.id !== p.id));
      refresh();
    } catch (e) { notify('Could not delete', e instanceof Error ? e.message : 'Please try again.'); }
  });

  return (
    <View style={st.box}>
      {items === null && !err ? <ActivityIndicator color={C.red} style={{ padding: 16 }} /> : null}
      {err ? <Text style={st.err}>{err}</Text> : null}
      {items && !items.length ? (
        <View style={st.empty}>
          <Text style={st.meta}>You have not added a property yet.</Text>
          <Btn small title="Add Listing" icon="add" onPress={() => router.push('/property-submit-front')} />
        </View>
      ) : null}
      {(items ?? []).slice(0, SHOW).map(p => {
        const [label, color] = LABEL[p.review ?? 'pending'] ?? LABEL.pending;
        return (
          <View key={p.id} style={st.row}>
            <Pressable onPress={() => router.push(`/properties/${p.id}`)} style={st.main} accessibilityRole="link">
              <Photo uri={p.img} fallback={[p.imgAlt, stockPhoto(p.type)]} style={st.img} />
              <View style={{ flex: 1 }}>
                <Text style={[st.status, { color }]}>{label}</Text>
                <Text style={st.name} numberOfLines={1}>{p.name}</Text>
                <Text style={st.meta} numberOfLines={1}>{placeTxt(p)} · {priceRange(p)}</Text>
              </View>
            </Pressable>
            <View style={st.actions}>
              <Btn small kind="outline" title="Edit" icon="create-outline" onPress={() => router.push({ pathname: '/property-submit-front', params: { id: String(p.id) } })} />
              <Btn small kind="outline" title="Delete" icon="trash-outline" onPress={() => remove(p)} />
            </View>
          </View>
        );
      })}
      {items && items.length ? (
        <Pressable onPress={() => router.push('/my-listings')} style={st.more} accessibilityRole="link">
          <Text style={st.link}>{items.length > SHOW ? `See all ${items.length} properties` : 'See enquiries for your properties'} ›</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const st = StyleSheet.create({
  box: { borderWidth: 1, borderColor: C.line, borderRadius: 6, overflow: 'hidden' },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 220 },
  img: { width: 72, height: 54, borderRadius: 4, backgroundColor: C.soft },
  status: { fontSize: 11, fontFamily: F.b, textTransform: 'uppercase' },
  name: { fontSize: 15, fontFamily: F.b, color: C.ink, marginTop: 1 },
  meta: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8 },
  empty: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 14 },
  more: { padding: 12, alignItems: 'center' },
  link: { fontSize: 14, fontFamily: F.m, color: C.red },
  err: { fontSize: 14, fontFamily: F.m, color: C.red, padding: 14 },
});
