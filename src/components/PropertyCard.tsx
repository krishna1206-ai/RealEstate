import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Property, stockPhoto } from '../data';
import { callUs, whatsappUs } from '../contact';
import { bathsRange, bedsRange, configTxt, Match, placeTxt, priceRange, Reason, sizeRange } from '../match';
import Photo from './Photo';
import { notify } from '../notify';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Badge, IconBtn } from './ui';

const MARK = { y: '✓', m: '≈', n: '×' } as const;
const COL = { y: C.ok, m: C.amber, n: C.mute } as const;

export function Reasons({ items }: { items: Reason[] }) {
  return (
    <View style={st.why}>
      {items.map(([k, t], i) => (
        <Text key={i} style={[st.whyTxt, { color: COL[k] }]}>
          <Text style={{ fontFamily: F.b }}>{MARK[k]} </Text>{t}
        </Text>
      ))}
    </View>
  );
}

export const matchColor = (v: number) => (v >= 80 ? C.ok : v >= 60 ? C.amber : C.mute);

function Spec({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  if (!text) return null;
  return (
    <View style={st.spec}>
      <Ionicons name={icon} size={16} color={C.mute} />
      <Text style={st.specTxt}>{text}</Text>
    </View>
  );
}

export default function PropertyCard({ p, m }: { p: Property; m?: Match | null }) {
  const router = useRouter();
  const { state, toggleFav, toggleCompare } = useStore();
  const fav = state.favs.includes(p.id);
  const cmp = state.compare.includes(p.id);
  const open = () => router.push(`/properties/${p.id}`);
  const compare = () => {
    const r = toggleCompare(p.id);
    if (r === 'full') notify('Compare is full', 'You can compare up to 3 properties. Remove one first.');
  };

  return (
    <View style={st.card}>
      <Pressable onPress={open} accessibilityRole="link" accessibilityLabel={`${p.name}, ${placeTxt(p)}`}>
        <View style={st.pic}>
          <Photo uri={p.img} fallback={[p.imgAlt, stockPhoto(p.type)]} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <View style={st.badges}>
            {p.featured && <Badge label="Featured" />}
            {p.tag && !p.featured ? <Badge label={p.tag} /> : null}
            <Badge label={p.listing} color={C.dark} />
          </View>
          <View style={st.tools}>
            <IconBtn icon={fav ? 'heart' : 'heart-outline'} on={fav} label="Add to favourites" onPress={() => toggleFav(p.id)} />
            <IconBtn icon="git-compare-outline" on={cmp} label="Compare" onPress={compare} />
          </View>
          <View style={st.priceBand}>
            <Text style={st.price}>{priceRange(p)}</Text>
            {m ? <Text style={[st.match, { backgroundColor: matchColor(m.s) }]}>{m.s}% match</Text> : null}
          </View>
        </View>
        <View style={st.body}>
          <Text style={st.name} numberOfLines={2}>{p.name}</Text>
          <View style={st.locRow}>
            <Ionicons name="location-outline" size={15} color={C.red} />
            <Text style={st.loc} numberOfLines={1}>{placeTxt(p)}{p.pin ? ` ${p.pin}` : ''}</Text>
          </View>
          <Text style={st.conf} numberOfLines={1}>{configTxt(p)}</Text>
          <View style={st.specs}>
            <Spec icon="bed-outline" text={bedsRange(p) && `${bedsRange(p)} Beds`} />
            <Spec icon="water-outline" text={bathsRange(p) && `${bathsRange(p)} Baths`} />
            <Spec icon="resize-outline" text={sizeRange(p)} />
          </View>
          {m ? <Reasons items={m.w.slice(0, 4)} /> : null}
        </View>
      </Pressable>
      <View style={st.foot}>
        <Text style={st.builder} numberOfLines={1}>{p.builder || `Ref IR${p.id}`}</Text>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Pressable onPress={callUs} style={st.act} accessibilityLabel="Call"><Ionicons name="call-outline" size={17} color={C.ink} /></Pressable>
          <Pressable onPress={() => router.push(`/enquiry/${p.id}`)} style={st.act} accessibilityLabel="Email enquiry"><Ionicons name="mail-outline" size={17} color={C.ink} /></Pressable>
          <Pressable onPress={() => whatsappUs(`Hi, I'm interested in ${p.name} (ref IR${p.id}). ${p.link}`.trim())} style={st.act} accessibilityLabel="WhatsApp">
            <Ionicons name="logo-whatsapp" size={17} color={C.ok} />
          </Pressable>
          <Pressable onPress={open} style={[st.act, st.details]} accessibilityRole="link"><Text style={st.detailsTxt}>Details</Text></Pressable>
        </View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: 6, overflow: 'hidden', backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  pic: { height: 210, backgroundColor: C.soft },
  badges: { position: 'absolute', left: 12, top: 12, flexDirection: 'row', gap: 6 },
  tools: { position: 'absolute', right: 10, top: 10, gap: 8 },
  priceBand: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: 'rgba(0,0,0,0.45)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  price: { color: C.white, fontSize: 19, fontFamily: F.b },
  match: { color: C.white, fontSize: 12, fontFamily: F.b, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3, overflow: 'hidden' },
  body: { padding: 14, paddingBottom: 10 },
  name: { fontSize: 18, fontFamily: F.b, color: C.ink },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  loc: { fontSize: 14, fontFamily: F.r, color: C.text, flex: 1 },
  conf: { fontSize: 14, fontFamily: F.m, color: C.ink, marginTop: 6 },
  specs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderColor: C.line },
  spec: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  specTxt: { fontSize: 13, fontFamily: F.r, color: C.text },
  why: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 3, marginTop: 10 },
  whyTxt: { fontSize: 13, fontFamily: F.r },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderColor: C.line },
  builder: { fontSize: 13, fontFamily: F.r, color: C.mute, flex: 1 },
  act: { minWidth: 36, height: 36, borderRadius: 4, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  details: { paddingHorizontal: 12, backgroundColor: C.red, borderColor: C.red },
  detailsTxt: { color: C.white, fontFamily: F.m, fontSize: 13 },
});
