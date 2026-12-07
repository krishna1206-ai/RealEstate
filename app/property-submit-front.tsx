import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Btn, Chip, Chips, Empty, Field, Label, Note, Page, Panel, Seg, Select, Wrap } from '../src/components/ui';
import { AM, areasOf, Cat, CITIES, ListingType } from '../src/data';
import { notify } from '../src/notify';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

interface Row { bhk: string; sqft: string; price: string }
const blank = {
  name: '', builder: '', city: 'Chennai', area: 'Porur', type: 'Apartment' as Cat, listing: 'New Booking' as ListingType,
  status: 'Ready', desc: '', amen: ['K', 'S', 'L'], rows: [{ bhk: '2', sqft: '', price: '' }] as Row[], photos: [] as string[],
};
const DEFAULT_PHOTO: Record<Cat, number> = { Apartment: 14, 'Independent House': 2, Plot: 15, Villa: 4 };

export default function AddListing() {
  const router = useRouter();
  const { user, addListing } = useStore();
  const [f, setF] = useState(blank);
  const set = (p: Partial<typeof blank>) => setF(x => ({ ...x, ...p }));
  const setRow = (i: number, p: Partial<Row>) => set({ rows: f.rows.map((r, k) => (k === i ? { ...r, ...p } : r)) });

  if (!user) {
    return (
      <Page>
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Text style={st.h1}>Add Listing</Text>
          <Empty>Sign in or register to list a property. Owners, agents and builders can all post listings.</Empty>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { next: '/property-submit-front' } })} />
            <Btn title="Register" kind="outline" onPress={() => router.push({ pathname: '/register', params: { next: '/property-submit-front' } })} />
          </View>
        </Wrap>
      </Page>
    );
  }

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.7, selectionLimit: 8 });
    if (!res.canceled) set({ photos: [...f.photos, ...res.assets.map(a => a.uri)].slice(0, 8) });
  };

  const submit = () => {
    const rows = f.rows.filter(r => +r.sqft && +r.price);
    if (!f.name.trim()) return notify('Missing title', 'Enter the property or project name.');
    if (!rows.length) return notify('Missing price', 'Add at least one configuration with size and price.');
    const hits = addListing({
      name: f.name.trim(), builder: f.builder.trim() || (user.role === 'Owner' ? 'Owner listing' : user.username),
      city: f.city, area: f.area, pin: CITIES[f.city].areas[f.area], type: f.type, listing: f.listing, featured: false, status: f.status,
      configs: rows.map(r => ({ bhk: f.type === 'Plot' ? 0 : +r.bhk || 1, sqft: +r.sqft, price: +r.price * 1e5 })),
      amen: f.amen.join(''), photos: f.photos.length ? f.photos : [DEFAULT_PHOTO[f.type]], desc: f.desc.trim() || undefined, owner: user.username,
    });
    setF(blank);
    notify(
      'Listing submitted',
      hits.length
        ? `It fits ${hits.length} saved customer ${hits.length === 1 ? 'requirement' : 'requirements'}: ${hits.map(r => `${r.name} (${r.phone})`).join(', ')}.`
        : 'No saved customer requirement fits it yet. It is now live in the listings.',
      () => router.push('/listings/residential'),
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Page>
        <Wrap style={{ paddingTop: 24, paddingBottom: 40, maxWidth: 760 }}>
          <Text style={st.h1}>Add Listing</Text>
          <Text style={st.sub}>On submitting, the listing is checked against every saved customer requirement.</Text>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Description</Text>
            <Field label="Property title" value={f.name} onChangeText={t => set({ name: t })} placeholder="e.g. Aster Grove Phase 2" />
            <Field label="Builder / owner name" unit="optional" value={f.builder} onChangeText={t => set({ builder: t })} />
            <Field label="Description" unit="optional" value={f.desc} onChangeText={t => set({ desc: t })} multiline />
            <View style={st.row}>
              <Select<Cat> label="Category" value={f.type} onChange={v => set({ type: v, rows: f.rows.map(r => ({ ...r, bhk: v === 'Plot' ? '0' : r.bhk === '0' ? '2' : r.bhk })) })}
                options={[{ v: 'Apartment', label: 'Apartment' }, { v: 'Independent House', label: 'Independent house' }, { v: 'Villa', label: 'Villa' }, { v: 'Plot', label: 'Land / plot' }]} />
              <Select label="Status" value={f.status} onChange={v => set({ status: v })}
                options={[{ v: 'Ready', label: 'Ready to move' }, { v: '2027', label: 'Possession 2027' }, { v: '2028', label: 'Possession 2028' }, { v: '2029', label: 'Possession 2029' }]} />
            </View>
            <Label>Listing type</Label>
            <Seg<ListingType> options={[{ v: 'New Booking', label: 'New booking' }, { v: 'Resale', label: 'Resale' }]} value={f.listing} onChange={v => set({ listing: v })} />
          </Panel>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Location</Text>
            <View style={st.row}>
              <Select label="City" value={f.city} onChange={v => set({ city: v, area: areasOf(v)[0] })} options={Object.keys(CITIES).map(c => ({ v: c, label: c }))} />
              <Select label="Area" value={f.area} onChange={v => set({ area: v })} options={areasOf(f.city).map(a => ({ v: a, label: a }))} />
            </View>
            <Note>Pin code: {CITIES[f.city].areas[f.area]}</Note>
          </Panel>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Price and sizes</Text>
            {f.rows.map((r, i) => (
              <View key={i} style={[st.row, { alignItems: 'flex-end' }]}>
                {f.type !== 'Plot' && <Field label="BHK" keyboardType="number-pad" value={r.bhk} onChangeText={t => setRow(i, { bhk: t.replace(/\D/g, '') })} style={{ maxWidth: 90 }} />}
                <Field label={f.type === 'Plot' ? 'Plot size' : 'Carpet area'} unit="ft²" keyboardType="number-pad" value={r.sqft} onChangeText={t => setRow(i, { sqft: t.replace(/\D/g, '') })} />
                <Field label="Price" unit="₹ lakh" keyboardType="decimal-pad" value={r.price} onChangeText={t => setRow(i, { price: t.replace(/[^\d.]/g, '') })} />
                {f.rows.length > 1 && (
                  <Pressable onPress={() => set({ rows: f.rows.filter((_, k) => k !== i) })} style={st.del} accessibilityLabel="Remove row">
                    <Ionicons name="trash-outline" size={18} color={C.red} />
                  </Pressable>
                )}
              </View>
            ))}
            <Btn title="Add another configuration" icon="add" kind="outline" small onPress={() => set({ rows: [...f.rows, { bhk: f.type === 'Plot' ? '0' : '3', sqft: '', price: '' }] })} style={{ alignSelf: 'flex-start', marginTop: 12, backgroundColor: C.bg }} />
          </Panel>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Amenities</Text>
            <Chips>{Object.entries(AM).map(([k, a]) => <Chip key={k} label={a.label} on={f.amen.includes(k)} onPress={() => set({ amen: f.amen.includes(k) ? f.amen.filter(x => x !== k) : [...f.amen, k] })} />)}</Chips>
          </Panel>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Photos</Text>
            <View style={st.photos}>
              {f.photos.map((u, i) => (
                <View key={u}>
                  <Image source={{ uri: u }} style={st.photo} />
                  <Pressable onPress={() => set({ photos: f.photos.filter((_, k) => k !== i) })} style={st.rm} accessibilityLabel="Remove photo">
                    <Ionicons name="close" size={14} color={C.white} />
                  </Pressable>
                </View>
              ))}
              {f.photos.length < 8 && (
                <Pressable onPress={pick} style={[st.photo, st.addPhoto]} accessibilityRole="button">
                  <Ionicons name="camera-outline" size={24} color={C.mute} />
                  <Text style={st.addTxt}>Add photos</Text>
                </Pressable>
              )}
            </View>
            <Note>Up to 8 photos. Without photos, a stock image is used.</Note>
          </Panel>

          <Btn title="Submit listing" onPress={submit} style={{ marginTop: 20 }} />
        </Wrap>
      </Page>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink },
  h2: { fontSize: 17, fontFamily: F.b, color: C.ink },
  sub: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  del: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 4, backgroundColor: C.bg },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  photo: { width: 104, height: 78, borderRadius: 4 },
  addPhoto: { borderWidth: 1, borderStyle: 'dashed', borderColor: C.mute, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  addTxt: { fontSize: 12, fontFamily: F.r, color: C.mute, marginTop: 2 },
  rm: { position: 'absolute', right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
});
