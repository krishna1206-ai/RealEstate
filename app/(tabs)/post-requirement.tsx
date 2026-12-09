import { useRouter } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import PropertyCard from '../../src/components/PropertyCard';
import { Btn, Chip, Chips, Empty, Field, Grid, Label, Note, Panel, Seg, Select, Wrap } from '../../src/components/ui';
import ListStatus from '../../src/components/ListStatus';
import { whatsappUs } from '../../src/contact';
import { AM, Cat, ListingType, START_REQ } from '../../src/data';
import { budgetTxt, needTxt, scoreAll } from '../../src/match';
import { ask, notify } from '../../src/notify';
import { useStore } from '../../src/store';
import { C, F } from '../../src/theme';

const num = (t: string) => +t.replace(/[^\d]/g, '') || 0;
const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]);
/** Offered in the City list even before they have listings. Anything else can be typed in. */
const MORE_CITIES = [
  'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Tiruppur', 'Erode', 'Vellore', 'Tirunelveli', 'Thoothukudi',
  'Thanjavur', 'Dindigul', 'Karur', 'Namakkal', 'Hosur', 'Kanchipuram', 'Chengalpattu', 'Tiruvallur', 'Cuddalore', 'Villupuram',
  'Nagercoil', 'Kumbakonam', 'Pollachi', 'Ooty', 'Puducherry', 'Bengaluru', 'Mysuru', 'Hyderabad', 'Kochi', 'Thiruvananthapuram',
  'Kozhikode', 'Thrissur', 'Palakkad', 'Visakhapatnam', 'Vijayawada', 'Tirupati', 'Mumbai', 'Pune', 'Delhi', 'Gurugram', 'Noida',
];

export default function PostRequirement() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { draft: r, patchDraft, setDraft, saveReq, props, cities, areasIn } = useStore();
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(12);
  const areas = useMemo(() => [...new Set([...r.areas, ...areasIn(r.city).slice(0, 30)])], [r.areas, r.city, areasIn]);
  // Cities with listings first (with counts), then other common cities a buyer may want, then the one they typed.
  const cityOpts = useMemo(() => {
    const have = new Set(cities.map(c => c.name.toLowerCase()));
    const more = MORE_CITIES.filter(n => !have.has(n.toLowerCase())).map(name => ({ name, n: 0 }));
    const all = [...cities, ...more];
    return all.some(c => c.name === r.city) ? all : [{ name: r.city, n: 0 }, ...all];
  }, [cities, r.city]);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [resultsY, setResultsY] = useState(0);
  const wide = width >= 980;

  const results = useMemo(() => scoreAll(r, props), [r, props]);
  const strong = results.filter(x => x.m.s >= 80).length;

  const save = async () => {
    if (!r.name.trim() || r.phone.replace(/\D/g, '').length < 10) {
      notify('Add your details', 'Enter your name and a 10-digit mobile number so an advisor can reach you.');
      return;
    }
    const top = scoreAll(r, props, 60);
    const n = top.length;
    setBusy(true);
    try {
      const res = await saveReq(r, top.map(x => x.p.id));
      if (res === 'sent') {
        notify('Requirement sent', `${n} ${n === 1 ? 'home fits' : 'homes fit'} it right now. An advisor will call you, and again when a new listing matches.`);
      } else {
        ask('Saved on this phone', 'We could not send it to our team just now, so the app will send it automatically later. You can also send it to an advisor on WhatsApp now.', 'Send on WhatsApp',
          () => whatsappUs(`Hi, I am ${r.name.trim()} (${r.phone.trim()}). I am looking for a ${needTxt(r)}, budget ${budgetTxt(r)}.`));
      }
    } catch (e) {
      notify('Could not send', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const form = (
    <Panel>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={st.h2}>Your requirement</Text>
        <Pressable onPress={() => setDraft({ ...START_REQ, name: r.name, phone: r.phone })} hitSlop={8}><Text style={st.link}>Reset</Text></Pressable>
      </View>
      <View style={st.row}>
        <Select custom label="City" value={r.city} onChange={v => patchDraft({ city: v, areas: [] })} options={cityOpts.map(c => ({ v: c.name, label: c.n ? `${c.name} (${c.n})` : c.name }))} />
        <Select<'Any' | Cat> label="Category" value={r.type} onChange={v => patchDraft({ type: v, bhk: v === 'Plot' ? '' : r.bhk })}
          options={[{ v: 'Any', label: 'Any' }, { v: 'Apartment', label: 'Apartment' }, { v: 'Independent House', label: 'Independent house' }, { v: 'Villa', label: 'Villa' }, { v: 'Plot', label: 'Land / plot' }]} />
      </View>
      <Label unit="(leave empty for any)">Preferred areas</Label>
      <Chips>{areas.map(a => <Chip key={a} label={a} on={r.areas.includes(a)} onPress={() => patchDraft({ areas: toggle(r.areas, a) })} />)}</Chips>
      <View style={st.row}>
        <Field label="Budget from" unit="₹ lakh" keyboardType="number-pad" value={r.min ? String(r.min) : ''} onChangeText={t => patchDraft({ min: num(t) })} />
        <Field label="Budget up to" unit="₹ lakh" keyboardType="number-pad" value={r.max ? String(r.max) : ''} onChangeText={t => patchDraft({ max: num(t) })} />
      </View>
      {r.type !== 'Plot' && (
        <>
          <Label>Bedrooms</Label>
          <Seg options={[{ v: '', label: 'Any' }, { v: '1', label: '1' }, { v: '2', label: '2' }, { v: '3', label: '3' }, { v: '4', label: '4+' }]} value={r.bhk} onChange={v => patchDraft({ bhk: v })} />
        </>
      )}
      <View style={st.row}>
        <Field label={r.type === 'Plot' ? 'Minimum plot size' : 'Minimum carpet area'} unit="ft²" keyboardType="number-pad" value={r.sqft ? String(r.sqft) : ''} onChangeText={t => patchDraft({ sqft: num(t) })} />
        <Select label="Possession" value={r.poss} onChange={v => patchDraft({ poss: v })}
          options={[{ v: 'Any', label: 'Any' }, { v: 'Ready', label: 'Ready to move' }, { v: '2027', label: 'By 2027' }, { v: '2028', label: 'By 2028' }]} />
      </View>
      <Label>Listing type</Label>
      <Seg<'Any' | ListingType> options={[{ v: 'Any', label: 'Any' }, { v: 'New Booking', label: 'New booking' }, { v: 'Resale', label: 'Resale' }]} value={r.listing} onChange={v => patchDraft({ listing: v })} />
      <Label>Must-have amenities</Label>
      <Chips>{Object.entries(AM).map(([k, a]) => <Chip key={k} label={a.label} on={r.amen.includes(k)} onPress={() => patchDraft({ amen: toggle(r.amen, k) })} />)}</Chips>
      <View style={st.row}>
        <Field label="Your name" value={r.name} onChangeText={t => patchDraft({ name: t })} autoComplete="name" textContentType="name" />
        <Field label="Mobile" value={r.phone} onChangeText={t => patchDraft({ phone: t })} keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
      </View>
      <Btn title={busy ? 'Sending…' : 'Save requirement & get alerts'} onPress={save} disabled={busy} style={{ marginTop: 18 }} />
      <Note>Your requirement goes to our advisors, who call you when a listing matches. Many listings show the price on request; an advisor will confirm it.</Note>
    </Panel>
  );

  const resultList = (
    <View onLayout={e => setResultsY(e.nativeEvent.layout.y)}>
      <Text style={[st.h2, { marginBottom: 4 }]}>Matching homes</Text>
      <Text style={st.sub}>Sorted by how well they fit. Each home is scored on area, budget, bedrooms, type, size, possession and amenities.</Text>
      <ListStatus />
      {results.length
        ? <>
          <Grid min={wide ? 320 : 300}>{results.slice(0, shown).map(x => <PropertyCard key={x.p.id} p={x.p} m={x.m} />)}</Grid>
          {shown < results.length && <Btn title={`Show more matches (${results.length - shown} more)`} kind="outline" onPress={() => setShown(n => n + 12)} style={{ alignSelf: 'center', marginTop: 20 }} />}
        </>
        : <Empty>No listings in {r.city} come close yet. Widen the budget or areas, or save this requirement and we will call you when one is listed.</Empty>}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView ref={scroll} stickyHeaderIndices={[0]} keyboardShouldPersistTaps="handled" style={{ backgroundColor: C.bg }}>
        <Pressable style={st.bar} onPress={() => scroll.current?.scrollTo({ y: resultsY, animated: true })} accessibilityRole="button">
          <Wrap style={st.barIn}>
            <Text style={st.barN}>{results.length}</Text>
            <Text style={st.barT}>{results.length === 1 ? 'listing matches' : 'listings match'}{results.length ? ` · ${strong} strong` : ''}</Text>
            {!wide && <Text style={st.barLink}>View ↓</Text>}
          </Wrap>
        </Pressable>
        <Wrap style={{ paddingTop: 20 }}>
          <Text style={st.h1}>Post your requirement</Text>
          <Text style={st.sub}>Tell us what you need; every listing is scored against it as you type.</Text>
          <View style={[{ gap: 28, marginTop: 8 }, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
            <View style={wide ? { width: 400 } : undefined}>{form}</View>
            <View style={{ flex: 1 }}>{resultList}</View>
          </View>
          <Btn title="Browse all listings" kind="outline" onPress={() => router.push('/listings/residential')} style={{ alignSelf: 'center', marginTop: 24 }} />
        </Wrap>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: C.dark },
  barIn: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingVertical: 12 },
  barN: { fontSize: 22, fontFamily: F.b, color: C.white },
  barT: { fontSize: 15, fontFamily: F.r, color: C.white, flex: 1 },
  barLink: { fontSize: 14, fontFamily: F.m, color: '#ff8a9a' },
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink, letterSpacing: -0.3 },
  h2: { fontSize: 19, fontFamily: F.b, color: C.ink },
  sub: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 4, marginBottom: 14 },
  link: { fontSize: 14, fontFamily: F.m, color: C.red },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
