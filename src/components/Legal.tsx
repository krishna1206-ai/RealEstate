import { Stack, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { callUs, emailUs } from '../contact';
import { COMPANY } from '../data';
import { C, F } from '../theme';
import { Page, Wrap } from './ui';

/** A paragraph, or a list when it is an array. */
export type Block = string | string[];
export interface Section { h: string; body: Block[] }

/** Layout for the privacy policy and terms: title, date, numbered sections, and how to reach the company. */
export default function Legal({ title, updated, intro, sections, other }: {
  title: string;
  updated: string;
  intro: string;
  sections: Section[];
  other: { label: string; href: '/privacy-policy' | '/terms' };
}) {
  const router = useRouter();
  return (
    <Page>
      <Stack.Screen options={{ title }} />
      <Wrap style={{ paddingTop: 24, paddingBottom: 40, maxWidth: 760 }}>
        <Text style={st.h1}>{title}</Text>
        <Text style={st.date}>Last updated {updated}</Text>
        <Text style={st.p}>{intro}</Text>
        {sections.map((s, i) => (
          <View key={s.h} style={{ marginTop: 22 }}>
            <Text style={st.h2}>{i + 1}. {s.h}</Text>
            {s.body.map((b, k) => (Array.isArray(b)
              ? <View key={k} style={{ marginTop: 6 }}>{b.map(li => (
                <View key={li} style={st.li}><Text style={st.dot}>•</Text><Text style={[st.p, { marginTop: 0, flex: 1 }]}>{li}</Text></View>
              ))}</View>
              : <Text key={k} style={st.p}>{b}</Text>))}
          </View>
        ))}

        <View style={st.contact}>
          <Text style={st.h2}>Contact us</Text>
          <Text style={st.p}>{COMPANY.name}, {COMPANY.offices[0].address}</Text>
          <Pressable onPress={() => emailUs()} accessibilityRole="link"><Text style={[st.p, st.link]}>{COMPANY.email}</Text></Pressable>
          <Pressable onPress={callUs} accessibilityRole="link"><Text style={[st.p, st.link]}>{COMPANY.phone}</Text></Pressable>
        </View>
        <Pressable onPress={() => router.push(other.href)} accessibilityRole="link" style={{ marginTop: 18 }}>
          <Text style={[st.p, st.link]}>Read our {other.label} ›</Text>
        </Pressable>
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  h1: { fontSize: 28, fontFamily: F.b, color: C.ink },
  date: { fontSize: 13, fontFamily: F.r, color: C.mute, marginTop: 4 },
  h2: { fontSize: 18, fontFamily: F.b, color: C.ink },
  p: { fontSize: 15, fontFamily: F.r, color: C.text, lineHeight: 23, marginTop: 8 },
  li: { flexDirection: 'row', gap: 8, marginTop: 4, paddingLeft: 4 },
  dot: { fontSize: 15, color: C.red, lineHeight: 23 },
  contact: { marginTop: 28, padding: 16, borderRadius: 6, borderWidth: 1, borderColor: C.line, backgroundColor: C.soft },
  link: { color: C.red, fontFamily: F.m },
});
