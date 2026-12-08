import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Emi from '../../src/components/Emi';
import Gallery from '../../src/components/Gallery';
import { matchColor, Reasons } from '../../src/components/PropertyCard';
import { Badge, Btn, Chip, ChipRow, Chips, Empty, Field, IconBtn, Label, Note, Page, Panel, Wrap } from '../../src/components/ui';
import { callUs, openMaps, openUrl, shareText, whatsappUs } from '../../src/contact';
import { amenIcon, COMPANY, Property } from '../../src/data';
import {
  baths, bathsRange, bedsRange, bhkTxt, configTxt, fromPrice, inr, match, money, nextDays, placeTxt, priceRange, propRef, sizeRange, statusTxt,
} from '../../src/match';
import Done from '../../src/components/Done';
import { sendForm } from '../../src/deliver';
import { notify } from '../../src/notify';
import { Sent, useStore } from '../../src/store';
import { C, F } from '../../src/theme';

const TIMES = ['10:00 AM', '11:00 AM', '12:00 PM', '2:00 PM', '3:00 PM', '4:00 PM', '5:00 PM', '6:00 PM'];

const overview = (p: Property) =>
  p.desc || `${p.name}: ${configTxt(p)} in ${placeTxt(p)}. ${priceRange(p)}. Call us for the brochure, price list and site visit.`;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={st.section}>
      <Text style={st.h2}>{title}</Text>
      {children}
    </View>
  );
}

export default function PropertyDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { byId, draft, state, toggleFav, toggleCompare, addEnq, user, loadDetail, loading } = useStore();
  const p = byId(Number(id));
  const [fetching, setFetching] = useState(true);
  useEffect(() => {
    let live = true;
    setFetching(true);
    loadDetail(Number(id)).finally(() => live && setFetching(false));
    return () => { live = false; };
  }, [id, loadDetail]);
  const days = nextDays(7);
  const [day, setDay] = useState(days[0]);
  const [time, setTime] = useState(TIMES[1]);
  const [name, setName] = useState(draft.name || user?.name || '');
  const [phone, setPhone] = useState(draft.phone || user?.mobile || '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [msg, setMsg] = useState('');
  // After sending, the form is replaced by a confirmation that shows what was sent.
  const [visitDone, setVisitDone] = useState<{ state: Sent; day: string; time: string; phone: string; wa: string } | null>(null);
  const [msgDone, setMsgDone] = useState<{ state: Sent; phone: string; wa: string } | null>(null);
  const [busy, setBusy] = useState<'' | 'visit' | 'msg'>('');

  if (!p && (fetching || loading)) {
    return (
      <Page>
        <Stack.Screen options={{ title: 'Loading…' }} />
        <Wrap style={{ paddingTop: 40, alignItems: 'center' }}><ActivityIndicator color={C.red} size="large" /></Wrap>
      </Page>
    );
  }
  if (!p) {
    return (
      <Page>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Wrap style={{ paddingTop: 24 }}>
          <Empty>This property is no longer listed.</Empty>
          <Btn title="Browse all listings" onPress={() => router.replace('/listings/residential')} style={{ marginTop: 14, alignSelf: 'flex-start' }} />
        </Wrap>
      </Page>
    );
  }

  const wide = width >= 980;
  const m = match(draft, p);
  const fav = state.favs.includes(p.id);
  const cmp = state.compare.includes(p.id);
  const pitch = `I'm interested in ${p.name} (ref ${propRef(p)}).`;
  const priced = p.configs.some(c => c.price);
  const photos = p.photos.length ? p.photos : [p.img];
  const where = [p.address, p.area, p.city, p.state, p.pin].filter(Boolean).join(', ');
  const facts: [string, string][] = [
    ['Property ID', propRef(p)],
    ['Category', p.type],
    ['Listing type', p.listing],
    ['Price', (p.priceNote ? p.priceNote + ' ' : '') + priceRange(p)],
    ['Bedrooms', bedsRange(p)],
    ['Bathrooms', bathsRange(p)],
    [p.type === 'Plot' ? 'Plot size' : 'Built-up area', sizeRange(p)],
    ['Status', statusTxt(p)],
    ['Agent', p.builder],
    ['Listed on', p.added],
  ].filter(([, v]) => v) as [string, string][];

  const valid = () => {
    if (!name.trim() || phone.replace(/\D/g, '').length < 10) {
      notify('Check your details', 'Enter your name and a 10-digit mobile number.');
      return false;
    }
    return true;
  };
  const book = async () => {
    if (!valid() || busy) return;
    setBusy('visit');
    const r = await sendForm(() => addEnq({ kind: 'Site visit', name: name.trim(), phone: phone.trim(), email: email.trim(), pid: p.id, day, time }));
    setBusy('');
    if (r) setVisitDone({ state: r, day, time, phone: phone.trim(), wa: `Hi, I would like to visit ${p.name} (ref ${propRef(p)}) on ${day} at ${time}. ${name.trim()}, ${phone.trim()}` });
  };
  const send = async () => {
    if (!valid() || busy) return;
    const text = msg.trim() || pitch;
    setBusy('msg');
    const r = await sendForm(() => addEnq({ kind: 'Enquiry', name: name.trim(), phone: phone.trim(), email: email.trim(), pid: p.id, msg: text }));
    setBusy('');
    if (r) { setMsgDone({ state: r, phone: phone.trim(), wa: `${text} ${name.trim()}, ${phone.trim()}` }); setMsg(''); }
  };
  const compare = () => {
    const r = toggleCompare(p.id);
    if (r === 'full') notify('Compare is full', 'You can compare up to 3 properties.');
    else if (r === 'added' && state.compare.length >= 1) router.push('/compare');
  };

  const contactBox = msgDone ? (
    <Done state={msgDone.state} title="Message sent"
      lines={[`About ${p.name} (ref ${propRef(p)}).`, `An advisor will call you back on ${msgDone.phone} shortly.`]}
      whatsapp={msgDone.wa} again="Send another message" onAgain={() => setMsgDone(null)} />
  ) : (
    <Panel>
      <Text style={st.h3}>Contact the agent</Text>
      <Text style={st.muted}>Mention ref {propRef(p)} when you call.</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
        <Btn title="Call" icon="call-outline" small onPress={callUs} style={{ flex: 1 }} />
        <Btn title="WhatsApp" icon="logo-whatsapp" small kind="outline" onPress={() => whatsappUs(`Hi, ${pitch}`)} style={{ flex: 1, backgroundColor: C.bg }} />
      </View>
      <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
      <Field label="Mobile" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <Field label="Email" unit="optional" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <Field label="Message" value={msg} onChangeText={setMsg} multiline placeholder={pitch} />
      <Btn title={busy === 'msg' ? 'Sending…' : 'Send message'} onPress={send} disabled={!!busy} style={{ marginTop: 14 }} />
    </Panel>
  );

  return (
    <Page>
      <Stack.Screen options={{ title: p.name }} />
      <Gallery photos={photos} height={wide ? 460 : 280} />
      <Wrap style={{ paddingTop: 20 }}>
        <View style={st.head}>
          <View style={{ flex: 1, minWidth: 260 }}>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 8 }}>
              {p.featured && <Badge label="Featured" />}
              {p.tag ? <Badge label={p.tag} /> : null}
              <Badge label={p.listing} color={C.dark} />
            </View>
            <Text style={st.h1}>{p.name}</Text>
            <View style={st.locRow}>
              <Ionicons name="location-outline" size={16} color={C.red} />
              <Text style={st.loc}>{placeTxt(p)}{p.pin ? ` ${p.pin}` : ''}</Text>
            </View>
          </View>
          <View style={{ alignItems: wide ? 'flex-end' : 'flex-start', gap: 10 }}>
            <Text style={st.price}>{priceRange(p)}</Text>
            {p.priceNote ? <Text style={st.muted}>{p.priceNote}</Text> : null}
            {priced && p.configs[0].sqft ? <Text style={st.muted}>₹{inr(p.rate || fromPrice(p) / p.configs[0].sqft)} / ft²</Text> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <IconBtn icon={fav ? 'heart' : 'heart-outline'} on={fav} label="Favourite" onPress={() => toggleFav(p.id)} style={st.tool} />
              <IconBtn icon="git-compare-outline" on={cmp} label="Compare" onPress={compare} style={st.tool} />
              <IconBtn icon="share-social-outline" label="Share" onPress={() => shareText(`${p.name}, ${placeTxt(p)}. ${priceRange(p)}. Ref ${propRef(p)}. ${COMPANY.site}/properties/${p.id}`)} style={st.tool} />
            </View>
          </View>
        </View>

        <View style={[st.cols, wide && { flexDirection: 'row', alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            {m ? (
              <View style={[st.fit, { borderColor: matchColor(m.s) }]}>
                <Text style={[st.fitN, { color: matchColor(m.s) }]}>{m.s}%</Text>
                <View style={{ flex: 1 }}>
                  <Text style={st.h3}>Match with your requirement</Text>
                  <Text style={st.muted}>{[m.cfg.bhk ? bhkTxt(m.cfg) : '', m.cfg.sqft ? `${inr(m.cfg.sqft)} ft²` : '', money(m.cfg.price)].filter(Boolean).join(', ')}</Text>
                  <Reasons items={m.w} />
                </View>
              </View>
            ) : (
              <Note>Post your requirement{p.city ? ` in ${p.city}` : ''} to see how well this home fits it.</Note>
            )}

            <Section title="Property details">
              <View style={st.facts}>
                {facts.map(([k, v]) => (
                  <View key={k} style={[st.fact, { width: wide ? '33.33%' : '50%' }]}>
                    <Text style={st.k}>{k}</Text>
                    <Text style={st.v}>{v}</Text>
                  </View>
                ))}
              </View>
            </Section>

            {priced && p.configs.every(c => c.sqft) && <Section title="Price list">
              <View style={st.table}>
                <View style={[st.tr, st.th]}>
                  <Text style={[st.td, st.thTxt]}>Type</Text>
                  <Text style={[st.td, st.thTxt, st.num]}>Size</Text>
                  {p.type !== 'Plot' && <Text style={[st.td, st.thTxt, st.num]}>Baths</Text>}
                  <Text style={[st.td, st.thTxt, st.num]}>Rate / ft²</Text>
                  <Text style={[st.td, st.thTxt, st.num]}>Price</Text>
                </View>
                {p.configs.map((c, k) => (
                  <View key={k} style={st.tr}>
                    <Text style={[st.td, { fontFamily: F.m, color: C.ink }]}>{bhkTxt(c)}</Text>
                    <Text style={[st.td, st.num]}>{inr(c.sqft)} ft²</Text>
                    {p.type !== 'Plot' && <Text style={[st.td, st.num]}>{baths(c.bhk)}</Text>}
                    <Text style={[st.td, st.num]}>₹{inr(c.price / c.sqft)}</Text>
                    <Text style={[st.td, st.num, { fontFamily: F.b, color: C.ink }]}>{money(c.price)}</Text>
                  </View>
                ))}
              </View>
              <Note>Prices exclude registration, stamp duty and GST where applicable.</Note>
            </Section>}

            <Section title="Overview">
              <Text style={st.body}>{overview(p)}</Text>
              {fetching && !p.desc ? <ActivityIndicator color={C.red} style={{ alignSelf: 'flex-start', marginTop: 8 }} /> : null}
              {p.link ? <Btn title="View on indiaresidential.com" icon="open-outline" kind="outline" small onPress={() => openUrl(p.link)} style={{ alignSelf: 'flex-start', marginTop: 12 }} /> : null}
            </Section>

            {p.amen.length ? (
              <Section title="Amenities">
                <View style={st.amens}>
                  {p.amen.map(k => (
                    <View key={k} style={st.amen}>
                      <Ionicons name={amenIcon(k) as React.ComponentProps<typeof Ionicons>['name']} size={18} color={C.red} />
                      <Text style={st.amenTxt}>{k}</Text>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}

            <Section title="Location">
              <Text style={st.body}>{where || placeTxt(p)}</Text>
              <Btn title="Open in Google Maps" icon="map-outline" kind="outline" small onPress={() => openMaps(where || p.name)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
            </Section>

            {priced && <Section title="EMI calculator"><Emi price={fromPrice(p)} /></Section>}

            <Section title="Schedule a site visit">
              {visitDone ? (
                <Done state={visitDone.state} title="Site visit requested"
                  lines={[`${visitDone.day} at ${visitDone.time}`, p.name, `Our advisor will call you on ${visitDone.phone} to confirm.`]}
                  whatsapp={visitDone.wa} again="Book another visit" onAgain={() => setVisitDone(null)} />
              ) : (<>
              <Label>Day</Label>
              <ChipRow>{days.map(d => <Chip key={d} label={d} on={day === d} onPress={() => setDay(d)} />)}</ChipRow>
              <Label>Time</Label>
              <Chips>{TIMES.map(t => <Chip key={t} label={t} on={time === t} onPress={() => setTime(t)} />)}</Chips>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
                <Field label="Mobile" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
              </View>
              <Btn title={busy === 'visit' ? 'Sending…' : 'Request site visit'} icon="calendar-outline" onPress={book} disabled={!!busy} style={{ alignSelf: 'flex-start', marginTop: 14 }} />
              </>)}
            </Section>

            {!wide && <View style={{ marginTop: 28 }}>{contactBox}</View>}
          </View>
          {wide && <View style={{ width: 360 }}>{contactBox}</View>}
        </View>

      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', paddingBottom: 18, borderBottomWidth: 1, borderColor: C.line },
  h1: { fontSize: 28, fontFamily: F.b, color: C.ink, letterSpacing: -0.4 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  loc: { fontSize: 15, fontFamily: F.r, color: C.text },
  price: { fontSize: 26, fontFamily: F.b, color: C.red },
  tool: { borderWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  cols: { gap: 32, marginTop: 20 },
  fit: { flexDirection: 'row', gap: 14, borderWidth: 1.5, borderRadius: 6, padding: 14, alignItems: 'flex-start' },
  fitN: { fontSize: 30, fontFamily: F.b, minWidth: 70 },
  section: { marginTop: 28 },
  h2: { fontSize: 20, fontFamily: F.b, color: C.ink, marginBottom: 10 },
  h3: { fontSize: 17, fontFamily: F.b, color: C.ink },
  muted: { fontSize: 14, fontFamily: F.r, color: C.mute, marginTop: 2 },
  body: { fontSize: 16, lineHeight: 25, fontFamily: F.r, color: C.text },
  facts: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderColor: C.line },
  fact: { paddingVertical: 10, paddingRight: 10, borderBottomWidth: 1, borderColor: C.line },
  k: { fontSize: 13, fontFamily: F.r, color: C.mute },
  v: { fontSize: 15, fontFamily: F.m, color: C.ink, marginTop: 2 },
  table: { borderWidth: 1, borderColor: C.line, borderRadius: 4, overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: 1, borderColor: C.line },
  th: { backgroundColor: C.soft },
  td: { flex: 1, paddingVertical: 10, paddingHorizontal: 8, fontSize: 14, fontFamily: F.r, color: C.text },
  thTxt: { fontSize: 13, fontFamily: F.m, color: C.ink },
  num: { textAlign: 'right' },
  amens: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  amen: { flexDirection: 'row', alignItems: 'center', gap: 8, width: '50%', minWidth: 160 },
  amenTxt: { fontSize: 15, fontFamily: F.r, color: C.ink, flexShrink: 1 },
});
