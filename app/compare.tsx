import { useRouter } from 'expo-router';
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Btn, Empty, Page, Wrap } from '../src/components/ui';
import { AM, photoUri, Property } from '../src/data';
import { bathsRange, bedsRange, configTxt, inr, priceRange, sizeRange, statusTxt } from '../src/match';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

const COL = 220;

export default function Compare() {
  const router = useRouter();
  const { state, byId, toggleCompare, clearCompare } = useStore();
  const list = state.compare.map(byId).filter((p): p is Property => !!p);

  if (!list.length) {
    return (
      <Page>
        <Wrap style={{ paddingTop: 24 }}>
          <Empty>Nothing to compare yet. Tap the compare icon on up to 3 listings.</Empty>
          <Btn title="Browse listings" onPress={() => router.push('/listings/residential')} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
        </Wrap>
      </Page>
    );
  }

  const rows: [string, (p: Property) => string][] = [
    ['Price', priceRange],
    ['Rate from', p => `₹${inr(Math.min(...p.configs.map(c => c.price / c.sqft)))} / ft²`],
    ['Category', p => p.type],
    ['Configuration', configTxt],
    ['Bedrooms', p => bedsRange(p) || '–'],
    ['Bathrooms', p => bathsRange(p) || '–'],
    ['Size', sizeRange],
    ['Location', p => `${p.area}, ${p.city}`],
    ['Status', statusTxt],
    ['Listing type', p => p.listing],
    ['Builder', p => p.builder],
  ];

  return (
    <Page>
      <Wrap style={{ paddingTop: 20 }}>
        <View style={st.top}>
          <Text style={st.h1}>Compare listings</Text>
          <Pressable onPress={clearCompare}><Text style={st.link}>Clear all</Text></Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View>
            <View style={st.tr}>
              <View style={st.lab} />
              {list.map(p => (
                <View key={p.id} style={st.cell}>
                  <Image source={{ uri: photoUri(p.photos[0], 500) }} style={st.img} />
                  <Pressable onPress={() => router.push(`/properties/${p.id}`)}><Text style={st.name}>{p.name}</Text></Pressable>
                  <Pressable onPress={() => toggleCompare(p.id)}><Text style={st.link}>Remove</Text></Pressable>
                </View>
              ))}
            </View>
            {rows.map(([k, f], i) => (
              <View key={k} style={[st.tr, i % 2 === 0 && { backgroundColor: C.soft }]}>
                <Text style={[st.lab, st.labTxt]}>{k}</Text>
                {list.map(p => <Text key={p.id} style={[st.cell, st.val]}>{f(p)}</Text>)}
              </View>
            ))}
            {Object.entries(AM).map(([k, a], i) => (
              <View key={k} style={[st.tr, (i + rows.length) % 2 === 0 && { backgroundColor: C.soft }]}>
                <Text style={[st.lab, st.labTxt]}>{a.label}</Text>
                {list.map(p => (
                  <Text key={p.id} style={[st.cell, st.val, { color: p.amen.includes(k) ? C.ok : C.mute, fontFamily: F.b }]}>{p.amen.includes(k) ? '✓' : '×'}</Text>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
        {list.length < 3 && <Btn title="Add another listing" kind="outline" onPress={() => router.push('/listings/residential')} style={{ alignSelf: 'flex-start', marginTop: 18 }} />}
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  h1: { fontSize: 24, fontFamily: F.b, color: C.ink },
  link: { fontSize: 14, fontFamily: F.m, color: C.red, paddingVertical: 4 },
  tr: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.line },
  lab: { width: 140, padding: 10 },
  labTxt: { fontSize: 14, fontFamily: F.m, color: C.ink },
  cell: { width: COL, padding: 10 },
  val: { fontSize: 14, fontFamily: F.r, color: C.text },
  img: { width: COL - 20, height: 120, borderRadius: 4, marginBottom: 8 },
  name: { fontSize: 16, fontFamily: F.b, color: C.ink },
});
