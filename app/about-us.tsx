import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Footer } from '../src/components/Chrome';
import { Btn, Grid, Note, P, Page, Title, Wrap } from '../src/components/ui';
import { CITIES, COMPANY, photoUri } from '../src/data';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

const SERVICES = [
  ['Requirement matching', 'Tell us what you need once. We score every listing against it and call you when a new one fits.'],
  ['Site visits', 'We arrange visits to the projects you shortlist and go with you on the day.'],
  ['Documentation', 'Help with title checks, sale agreements, registration appointments and possession.'],
  ['List your property', 'Owners, agents and builders can post apartments, houses, villas and plots for free.'],
];

const FAQ = [
  ['Is it free to search for properties?', 'Yes. Searching, saving favourites and posting a requirement are free for buyers.'],
  ['Do you provide home loans?', 'No, we are not a lender. We can introduce you to banks and help you gather the documents they ask for.'],
  ['How soon does my listing go live?', 'In this version it goes live immediately. Once connected to the server, our team will verify each listing before it is published.'],
  ['Which cities do you cover?', `${Object.keys(CITIES).join(' and ')}, with more cities to follow.`],
];

export default function About() {
  const router = useRouter();
  const { props } = useStore();
  const [open, setOpen] = useState<number | null>(0);
  const stats: [number, string][] = [
    [props.length, 'Active listings'],
    [Object.values(CITIES).reduce((n, c) => n + Object.keys(c.areas).length, 0), 'Areas covered'],
    [new Set(props.map(p => p.builder)).size, 'Builders and owners'],
  ];

  return (
    <Page>
      <Image source={{ uri: photoUri(17, 1600) }} style={st.hero} />
      <Wrap style={{ paddingTop: 26, maxWidth: 900 }}>
        <Title>About {COMPANY.name}</Title>
        <P>{COMPANY.name} is a residential property portal for buyers in {Object.keys(CITIES).join(' and ')}. We list apartments, independent houses, villas and plots from builders, agents and owners, both new bookings and resales.</P>
        <P>What sets us apart is requirement matching. Instead of scrolling through every listing, you tell us your budget, preferred areas, size and must-haves. We score each property against them and call you as soon as something new fits.</P>
        <View style={st.stats}>
          {stats.map(([n, t]) => <View key={t} style={st.stat}><Text style={st.n}>{n}</Text><Text style={st.t}>{t}</Text></View>)}
        </View>

        <Text style={st.h2}>What we do</Text>
        <Grid min={260} gap={14}>
          {SERVICES.map(([t, d]) => (
            <View key={t} style={st.svc}><Text style={st.svcT}>{t}</Text><Text style={st.svcD}>{d}</Text></View>
          ))}
        </Grid>

        <Text style={st.h2}>Frequently asked questions</Text>
        {FAQ.map(([q, a], i) => (
          <Pressable key={q} onPress={() => setOpen(open === i ? null : i)} style={st.faq} accessibilityRole="button" accessibilityState={{ expanded: open === i }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <Text style={st.q}>{q}</Text>
              <Text style={st.q}>{open === i ? '−' : '+'}</Text>
            </View>
            {open === i && <Text style={st.a}>{a}</Text>}
          </Pressable>
        ))}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 24 }}>
          <Btn title="Post your requirement" onPress={() => router.push('/post-requirement')} />
          <Btn title="Contact us" kind="outline" onPress={() => router.push('/contact-us')} />
        </View>
        <Note>Company description, figures and contact details are sample content; replace them with the client's own.</Note>
      </Wrap>
      <Footer />
    </Page>
  );
}

const st = StyleSheet.create({
  hero: { width: '100%', height: 240 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginVertical: 24 },
  stat: { flexGrow: 1, flexBasis: 150, backgroundColor: C.soft, borderRadius: 6, padding: 16, borderWidth: 1, borderColor: C.line },
  n: { fontSize: 30, fontFamily: F.b, color: C.red },
  t: { fontSize: 14, fontFamily: F.r, color: C.text },
  h2: { fontSize: 20, fontFamily: F.b, color: C.ink, marginTop: 28, marginBottom: 12 },
  svc: { borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 16 },
  svcT: { fontSize: 16, fontFamily: F.b, color: C.ink },
  svcD: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 4, lineHeight: 22 },
  faq: { borderBottomWidth: 1, borderColor: C.line, paddingVertical: 14 },
  q: { fontSize: 16, fontFamily: F.m, color: C.ink, flexShrink: 1 },
  a: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 8, lineHeight: 22 },
});
