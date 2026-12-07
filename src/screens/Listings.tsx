import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Footer } from '../components/Chrome';
import PropertyCard from '../components/PropertyCard';
import { Btn, Empty, Grid, Page, Select, Wrap } from '../components/ui';
import ListStatus from '../components/ListStatus';
import { BUDGETS, catBySlug, CATS } from '../data';
import { fromPrice, inArea, inCity } from '../match';
import { useStore } from '../store';
import { C, F } from '../theme';

const SORTS = [
  { v: 'default', label: 'Default' },
  { v: 'new', label: 'Newest first' },
  { v: 'old', label: 'Oldest first' },
  { v: 'plh', label: 'Price low to high' },
  { v: 'phl', label: 'Price high to low' },
  { v: 'size', label: 'Size large to small' },
  { v: 'beds', label: 'Bedrooms high to low' },
];
const TYPES = [{ v: '', label: 'All types' }, { v: 'New Booking', label: 'New Booking' }, { v: 'Resale', label: 'Resales' }];
const PAGE = 6;

export interface ListingParams { category?: string; city?: string; area?: string; budget?: string; listing?: string; q?: string }

export default function Listings({ params, inTab }: { params: ListingParams; inTab?: boolean }) {
  const router = useRouter();
  const { props, state, cities, areasIn } = useStore();
  const [cat, setCat] = useState(params.category ?? 'residential');
  const [city, setCity] = useState(params.city ?? '');
  const [area, setArea] = useState(params.area ?? '');
  const [budget, setBudget] = useState(params.budget ?? '');
  const [listing, setListing] = useState(params.listing ?? '');
  const [q, setQ] = useState(params.q ?? '');
  const [sort, setSort] = useState('default');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    setCat(params.category ?? 'residential'); setCity(params.city ?? ''); setArea(params.area ?? '');
    setBudget(params.budget ?? ''); setListing(params.listing ?? ''); setQ(params.q ?? '');
  }, [params.category, params.city, params.area, params.budget, params.listing, params.q]);
  useEffect(() => setShown(PAGE), [cat, city, area, budget, listing, q, sort]);

  const c = catBySlug(cat);
  const list = useMemo(() => {
    const t = q.toLowerCase().trim();
    const [lo, hi] = budget ? budget.split('-').map(n => +n * 1e5) : [0, 0];
    const out = props.filter(p =>
      (!c.type || p.type === c.type) && (!city || inCity(p, city)) && (!area || inArea(p, area)) &&
      (!listing || p.listing === listing) &&
      (!budget || p.configs.some(x => x.price && x.price >= lo && (!hi || x.price <= hi))) &&
      (!t || `${p.name} ${p.area} ${p.city} ${p.state} ${p.builder} ir${p.id}`.toLowerCase().includes(t)));
    const by: Record<string, (a: typeof out[0], b: typeof out[0]) => number> = {
      default: (a, b) => Number(b.featured) - Number(a.featured) || b.added.localeCompare(a.added),
      new: (a, b) => b.added.localeCompare(a.added),
      old: (a, b) => a.added.localeCompare(b.added),
      plh: (a, b) => (fromPrice(a) || Infinity) - (fromPrice(b) || Infinity),
      phl: (a, b) => fromPrice(b) - fromPrice(a),
      size: (a, b) => Math.max(...b.configs.map(x => x.sqft)) - Math.max(...a.configs.map(x => x.sqft)),
      beds: (a, b) => Math.max(...b.configs.map(x => x.bhk)) - Math.max(...a.configs.map(x => x.bhk)),
    };
    return out.sort(by[sort]);
  }, [props, c.type, city, area, budget, listing, q, sort]);

  const heading = `Properties listed in ${c.label}${area ? `, ${area}` : city ? `, ${city}` : ''}`;
  const clear = () => { setCity(''); setArea(''); setBudget(''); setListing(''); setQ(''); setSort('default'); };

  return (
    <Page>
      {!inTab && <Stack.Screen options={{ title: c.label }} />}
      <Wrap style={{ paddingTop: 18 }}>
        <View style={st.crumbs}>
          <Pressable onPress={() => router.push('/')}><Text style={st.crumb}>Home</Text></Pressable>
          <Text style={st.crumbSep}>›</Text>
          <Text style={[st.crumb, { color: C.ink }]}>{c.label}</Text>
        </View>
        <Text style={st.h1}>{heading}</Text>

        <View style={st.cats}>
          {CATS.map(x => (
            <Pressable key={x.slug} onPress={() => setCat(x.slug)} style={[st.cat, cat === x.slug && st.catOn]} accessibilityRole="tab" accessibilityState={{ selected: cat === x.slug }}>
              <Text style={[st.catTxt, cat === x.slug && { color: C.white }]}>{x.label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={st.filters}>
          <TextInput value={q} onChangeText={setQ} placeholder="Search project, place or ref no." placeholderTextColor={C.mute} style={st.search} />
          <Select value={listing} onChange={setListing} options={TYPES} />
          <Select value={city} onChange={v => { setCity(v); setArea(''); }} options={[{ v: '', label: 'All cities' }, ...cities.map(x => ({ v: x.name, label: `${x.name} (${x.n})` }))]} />
          <Select value={area} onChange={setArea} options={[{ v: '', label: city ? 'All areas' : 'Pick a city first' }, ...(city ? areasIn(city) : []).map(x => ({ v: x, label: x }))]} />
          <Select value={budget} onChange={setBudget} options={BUDGETS} />
          <Select value={sort} onChange={setSort} options={SORTS} />
        </View>
        <View style={st.countRow}>
          <Text style={st.count}>{list.length} {list.length === 1 ? 'listing' : 'listings'}</Text>
          {state.compare.length ? (
            <Pressable onPress={() => router.push('/compare')}><Text style={st.link}>Compare ({state.compare.length}) ›</Text></Pressable>
          ) : null}
          <Pressable onPress={clear} style={{ marginLeft: 'auto' }}><Text style={st.link}>Clear filters</Text></Pressable>
        </View>

        <ListStatus />
        {list.length ? (
          <Grid>{list.slice(0, shown).map(p => <PropertyCard key={p.id} p={p} />)}</Grid>
        ) : (
          <Empty>{props.length ? 'No listings fit these filters. Clear a filter, or post your requirement and we will call you when one is listed.' : 'Listings will appear here once they load.'}</Empty>
        )}
        {shown < list.length && (
          <Btn title={`Load more listings (${list.length - shown} more)`} kind="outline" onPress={() => setShown(n => n + PAGE)} style={{ alignSelf: 'center', marginTop: 24 }} />
        )}
        <Btn title="Post your requirement" kind="dark" onPress={() => router.push('/post-requirement')} style={{ alignSelf: 'center', marginTop: 14 }} />
      </Wrap>
      <Footer />
    </Page>
  );
}

const st = StyleSheet.create({
  crumbs: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  crumb: { fontSize: 14, fontFamily: F.r, color: C.mute },
  crumbSep: { color: C.mute },
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink, marginTop: 6, letterSpacing: -0.3 },
  cats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16 },
  cat: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 4, borderWidth: 1, borderColor: C.line },
  catOn: { backgroundColor: C.red, borderColor: C.red },
  catTxt: { fontSize: 14, fontFamily: F.m, color: C.ink },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, padding: 14, backgroundColor: C.soft, borderRadius: 6, borderWidth: 1, borderColor: C.line },
  search: { flexGrow: 2, flexBasis: 240, minHeight: 46, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 12, fontSize: 16, fontFamily: F.r, color: C.ink, backgroundColor: C.bg },
  countRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginVertical: 16 },
  count: { fontSize: 15, fontFamily: F.m, color: C.ink },
  link: { fontSize: 14, fontFamily: F.m, color: C.red },
});
