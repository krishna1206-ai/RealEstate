import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, ImageBackground, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Footer } from '../../src/components/Chrome';
import PropertyCard from '../../src/components/PropertyCard';
import { Btn, Grid, Page, Select, Title, Wrap } from '../../src/components/ui';
import ListStatus from '../../src/components/ListStatus';
import { BUDGETS, CATS, photoUri } from '../../src/data';
import { inCity } from '../../src/match';
import { useStore } from '../../src/store';
import { C, F } from '../../src/theme';

const STEPS = [
  { icon: 'create-outline' as const, t: 'Post your requirement', d: 'City, areas, budget, BHK, size and the amenities you need.' },
  { icon: 'analytics-outline' as const, t: 'See every home scored', d: 'Each listing gets a match % with the reasons it fits or falls short.' },
  { icon: 'call-outline' as const, t: 'We call when one fits', d: 'New listings are checked against your requirement the moment they go live.' },
];

export default function Home() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { props, cities, areasIn } = useStore();
  const [cat, setCat] = useState('residential');
  const [city, setCity] = useState('Chennai');
  const [area, setArea] = useState('');
  const [budget, setBudget] = useState('');
  const wide = width >= 760;

  const open = props.filter(p => p.tag !== 'Sold'); // newest first
  const featured = open.filter(p => p.featured).slice(0, 6);
  const launches = open.filter(p => p.listing === 'New Booking' && p.type !== 'Plot' && !featured.includes(p)).slice(0, 6);
  const plots = open.filter(p => p.type === 'Plot' && inCity(p, 'Chennai') && !featured.includes(p)).slice(0, 3);
  const builders = [...new Set(props.map(p => p.builder).filter(Boolean))].slice(0, 24);
  const top = cities.slice(0, 4);
  const cityOpts = cities.slice(0, 40).map(c => ({ v: c.name, label: c.name }));
  const search = () => router.push({ pathname: '/listings/[category]', params: { category: cat, city, area, budget } });
  const count = (type: string | null) => props.filter(p => !type || p.type === type).length;

  return (
    <Page>
      <ImageBackground source={{ uri: photoUri(10, 1600) }} style={st.hero} resizeMode="cover">
        <View style={st.heroShade} />
        <Wrap style={{ paddingVertical: wide ? 64 : 32 }}>
          <Text style={[st.h1, wide && { fontSize: 44, lineHeight: 50 }]}>Apartments, villas, plots and independent homes for sale</Text>
          <Text style={st.lead}>New bookings and resales{top.length ? ` in ${top.slice(0, 3).map(c => c.name).join(', ')} and more` : ''}, matched to your requirement.</Text>
          <View style={[st.search, wide && { flexDirection: 'row', alignItems: 'flex-end' }]}>
            <Select label="Category" value={cat} onChange={setCat} options={CATS.map(c => ({ v: c.slug, label: c.label }))} />
            <Select label="City" value={city} onChange={v => { setCity(v); setArea(''); }} options={cityOpts.length ? cityOpts : [{ v: 'Chennai', label: 'Chennai' }]} />
            <Select label="Area" value={area} onChange={setArea} options={[{ v: '', label: 'All areas' }, ...areasIn(city).map(a => ({ v: a, label: a }))]} />
            <Select label="Budget" value={budget} onChange={setBudget} options={BUDGETS} />
            <Btn title="Search" icon="search" onPress={search} style={{ minWidth: 130, marginTop: wide ? 0 : 16 }} />
          </View>
          <Pressable onPress={() => router.push('/post-requirement')} style={st.matchLink} accessibilityRole="link">
            <Text style={st.matchTxt}>Can't find it? Post your requirement and we'll match homes for you ›</Text>
          </Pressable>
        </Wrap>
      </ImageBackground>

      <Wrap style={st.sec}>
        <ListStatus />
        <Title sub="Pick a type of home to see every listing.">Browse by category</Title>
        <Grid min={240} gap={14}>
          {CATS.slice(1).map(c => (
            <Pressable key={c.slug} onPress={() => router.push(`/listings/${c.slug}`)} style={st.cat} accessibilityRole="link">
              <Image source={{ uri: photoUri(c.photo, 600) }} style={StyleSheet.absoluteFill} />
              <View style={st.catShade} />
              <Text style={st.catName}>{c.label}</Text>
              <Text style={st.catN}>{count(c.type)} listings</Text>
            </Pressable>
          ))}
        </Grid>
      </Wrap>

      <Wrap style={st.sec}>
        <Title sub="Hot offers from our listings." action="View all" onAction={() => router.push('/listings/residential')}>Featured properties</Title>
        <Grid>{(featured.length ? featured : open.slice(0, 6)).map(p => <PropertyCard key={p.id} p={p} />)}</Grid>
      </Wrap>

      <View style={st.band}>
        <Wrap>
          <Title sub="The newest homes to open bookings.">Latest property launches</Title>
          <Grid>{launches.map(p => <PropertyCard key={p.id} p={p} />)}</Grid>
        </Wrap>
      </View>

      <Wrap style={st.sec}>
        <Title sub="The newest plotted layouts around Chennai." action="All plots" onAction={() => router.push({ pathname: '/listings/[category]', params: { category: 'plots-for-sale', city: 'Chennai' } })}>
          Residential land and plots for sale in Chennai
        </Title>
        <Grid>{plots.map(p => <PropertyCard key={p.id} p={p} />)}</Grid>
      </Wrap>

      <View style={st.band}>
        <Wrap>
          <Title>How requirement matching works</Title>
          <Grid min={240} gap={14}>
            {STEPS.map(s => (
              <View key={s.t} style={st.step}>
                <View style={st.stepIcon}><Ionicons name={s.icon} size={22} color={C.red} /></View>
                <Text style={st.stepT}>{s.t}</Text>
                <Text style={st.stepD}>{s.d}</Text>
              </View>
            ))}
          </Grid>
          <Btn title="Post your requirement" onPress={() => router.push('/post-requirement')} style={{ alignSelf: 'flex-start', marginTop: 20 }} />
        </Wrap>
      </View>

      {builders.length >= 3 && (
        <Wrap style={st.sec}>
          <Title sub="Developers and agents with listings on our books.">Our builder partners</Title>
          <View style={st.partners}>
            {builders.map(b => <Text key={b} style={st.partner}>{b}</Text>)}
          </View>
        </Wrap>
      )}

      <Wrap style={st.sec}>
        <Title>Popular locations</Title>
        {top.map(({ name: c }) => (
          <View key={c} style={{ marginBottom: 14 }}>
            <Text style={st.cityHead}>{c}</Text>
            <View style={st.locs}>
              {(areasIn(c).length ? areasIn(c).slice(0, 10) : [c]).map(a => (
                <Pressable key={a} onPress={() => router.push({ pathname: '/listings/[category]', params: a === c ? { category: 'residential', city: c } : { category: 'residential', city: c, area: a } })} accessibilityRole="link">
                  <Text style={st.loc}>Homes and plots in {a}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </Wrap>
      <Footer />
    </Page>
  );
}

const st = StyleSheet.create({
  hero: { width: '100%' },
  heroShade: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,20,28,0.55)' },
  h1: { color: C.white, fontSize: 30, lineHeight: 36, fontFamily: F.b, letterSpacing: -0.5, maxWidth: 760 },
  lead: { color: '#e6eaee', fontSize: 17, fontFamily: F.r, marginTop: 10, marginBottom: 22, maxWidth: 640 },
  search: { backgroundColor: C.bg, borderRadius: 6, padding: 16, paddingTop: 2, gap: 12 },
  matchLink: { marginTop: 14 },
  matchTxt: { color: C.white, fontFamily: F.m, fontSize: 15, textDecorationLine: 'underline' },
  sec: { paddingTop: 44 },
  band: { backgroundColor: C.soft, paddingVertical: 44, marginTop: 44 },
  cat: { height: 170, borderRadius: 6, overflow: 'hidden', justifyContent: 'flex-end', padding: 16 },
  catShade: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.38)' },
  catName: { color: C.white, fontSize: 20, fontFamily: F.b },
  catN: { color: '#eef1f4', fontSize: 14, fontFamily: F.r, marginTop: 2 },
  step: { backgroundColor: C.bg, borderRadius: 6, padding: 18, borderWidth: 1, borderColor: C.line },
  stepIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.redSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  stepT: { fontSize: 17, fontFamily: F.b, color: C.ink },
  stepD: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 4, lineHeight: 22 },
  partners: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  partner: { borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 16, paddingVertical: 14, fontFamily: F.b, fontSize: 15, color: C.text },
  cityHead: { fontSize: 16, fontFamily: F.b, color: C.ink, marginBottom: 6 },
  locs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 },
  loc: { fontSize: 14, fontFamily: F.r, color: C.red, paddingVertical: 4 },
});
