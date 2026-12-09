import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { ApiError, fetchDetail, Photo, reportError, saveListing } from '../src/api';
import { Btn, Chip, Chips, Empty, Field, Label, Note, Page, Panel, Seg, Select, Wrap } from '../src/components/ui';
import { AM, amenCode, Cat, ListingType, Property, stockPhoto } from '../src/data';
import { today } from '../src/match';
import { notify } from '../src/notify';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

const blank = {
  name: '', builder: '', desc: '', type: 'Apartment' as Cat, listing: 'New Booking' as ListingType, status: 'Ready',
  city: 'Chennai', area: '', zip: '', address: '', bhk: '2', baths: '2', sqft: '', price: '', amen: [] as string[], photos: [] as Photo[],
};
const digits = (t: string) => t.replace(/\D/g, '');
/** The form is filled in one step at a time. */
const STEPS = ['Description', 'Location', 'Price and size', 'Media'];

/** The form filled in from a saved listing, for editing. */
const formOf = (p: Property): typeof blank => ({
  name: p.name, builder: p.builder, desc: p.desc ?? '', type: p.type, listing: p.listing, status: p.status || 'Ready',
  city: p.city, area: p.area, zip: p.pin, address: p.address ?? '', bhk: String(p.configs[0]?.bhk || ''), baths: String(p.baths || ''),
  sqft: String(p.configs[0]?.sqft || ''), price: p.configs[0]?.price ? String(+(p.configs[0].price / 1e5).toFixed(2)) : '',
  amen: p.amen.map(a => amenCode(a)).filter((a): a is string => !!a), photos: p.photos.filter(u => /^https?:/.test(u)).map(uri => ({ uri })),
});

export default function AddListing() {
  const router = useRouter();
  const { user, token, cities, areasIn, demo, addLocalListing, refresh } = useStore();
  const { id: idParam } = useLocalSearchParams<{ id?: string }>();
  const editId = Number(idParam) > 0 ? Number(idParam) : undefined;
  const [f, setF] = useState(blank);
  const [step, setStep] = useState('');
  const [loadingEdit, setLoadingEdit] = useState(!!editId);
  const [editErr, setEditErr] = useState('');
  const [review, setReview] = useState('');
  const [page, setPage] = useState(0);
  const [stepErr, setStepErr] = useState('');
  const set = (p: Partial<typeof blank>) => { setF(x => ({ ...x, ...p })); setStepErr(''); };

  // Editing: load the saved listing into the form.
  useEffect(() => {
    if (!editId || !token || demo) { setLoadingEdit(false); return; }
    setLoadingEdit(true);
    fetchDetail(editId, 'api', token)
      .then(p => { setF(formOf(p)); setReview(p.review ?? ''); })
      .catch(e => setEditErr(e instanceof Error ? e.message : 'Could not load this listing.'))
      .finally(() => setLoadingEdit(false));
  }, [editId, token, demo]);

  // A visitor fills in the form first. Submit asks them to sign in; the form stays filled
  // (login and register open on top of it), and the listing is sent as soon as they are signed in.
  const [needSignIn, setNeedSignIn] = useState(false);
  const signedIn = !!user && !!token;
  useEffect(() => {
    if (needSignIn && signedIn) { setNeedSignIn(false); submit(); }
  }, [needSignIn, signedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  if (editId && !signedIn) {
    return (
      <Page>
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>Sign in to edit your listing.</Empty>
          <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { back: '1' } })} style={{ alignSelf: 'flex-start', marginTop: 16 }} />
        </Wrap>
      </Page>
    );
  }

  const pick = async () => {
    try {
      // On phones the photo also comes back as text (base64), which is how it is sent to the server.
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.6, selectionLimit: 8, base64: Platform.OS !== 'web',
      });
      if (!res.canceled) set({ photos: [...f.photos, ...res.assets.map(a => ({ uri: a.uri, name: a.fileName, type: a.mimeType, base64: a.base64 }))].slice(0, 8) });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      reportError('pick photos', msg, token);
      notify('Could not open your photos', msg);
    }
  };

  /** Shows a problem and also writes it to the server log, so it can be traced on phones. */
  const warn = (title: string, msg: string) => {
    reportError(editId ? 'edit listing' : 'add listing', `${title}: ${msg}`, token);
    notify(title, msg);
  };

  /** What is missing on a step, or '' when it is complete. */
  const missing = (i: number) =>
    i === 0 ? (f.name.trim().length < 3 ? 'Enter the property or project name.' : '')
      : i === 1 ? (!f.city.trim() ? 'Enter the city.' : '')
      : i === 2 ? (!+f.sqft ? 'Enter the size in ft².' : !+f.price ? 'Enter the price in lakh.' : '')
      : '';
  const goTo = (i: number) => { setStepErr(''); setPage(i); };
  const next = () => {
    const m = missing(page);
    if (m) { setStepErr(m); return; }
    goTo(page + 1);
  };

  const submit = async () => {
    const bad = STEPS.findIndex((_, i) => missing(i));
    if (bad >= 0) { setPage(bad); setStepErr(missing(bad)); return; }
    if (!user || !token) { setNeedSignIn(true); return; }
    if (demo) {
      const type = f.type, sqft = +f.sqft, price = Math.round(+f.price * 1e5);
      addLocalListing({
        id: -Date.now(), name: f.name.trim(), builder: f.builder.trim(), city: f.city.trim(), area: f.area.trim(), state: '', pin: f.zip.trim(),
        type, listing: f.listing, featured: false, tag: '', status: f.status, rate: 0, priceNote: '',
        configs: [{ bhk: type === 'Plot' ? 0 : +f.bhk || 0, sqft, price }], amen: f.amen.map(k => AM[k].label),
        img: f.photos[0]?.uri || stockPhoto(type), imgAlt: stockPhoto(type), photos: f.photos.map(p => p.uri),
        desc: f.desc.trim() || undefined, address: f.address.trim() || undefined, added: today(), link: '',
      }, 'live');
      setF(blank); setPage(0);
      notify('Listing added', 'Demo mode: it shows in the app on this device only. With the server connected, listings are saved for everyone.', () => router.push('/admin'));
      return;
    }
    setStep('Starting…');
    try {
      const p = await saveListing({
        title: f.name.trim(), builder: f.builder.trim(), description: f.desc.trim(), type: f.type, listing: f.listing, possession: f.status,
        city: f.city.trim(), area: f.area.trim(), pin: f.zip.trim(), address: f.address.trim(), price: Math.round(+f.price * 1e5), sqft: +f.sqft,
        bhk: f.type === 'Plot' ? 0 : +f.bhk || 0, baths: f.type === 'Plot' ? 0 : +f.baths || 0, amenities: f.amen.map(k => AM[k].label),
      }, f.photos, token, editId, setStep);
      setF(blank); setPage(0);
      refresh();
      const back = () => router.replace(user.staff ? '/admin' : '/my-listings');
      if (p.review === 'published') {
        notify(editId ? 'Changes saved' : 'Listing published', editId ? 'The listing is updated in the app.' : 'It is live in the app now.', back);
      } else {
        notify(editId ? 'Changes sent for review' : 'Listing submitted', 'Thank you. It is with the administrator now. You get a notification when it is published and visible to everyone.', back);
      }
    } catch (e) {
      warn(editId ? 'Could not save' : 'Could not submit', e instanceof ApiError && e.noServer
        ? 'Listing from the app is not switched on yet. Please call us to list your property.'
        : e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setStep('');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Page key={page}>
        <Wrap style={{ paddingTop: 24, paddingBottom: 40, maxWidth: 760 }}>
          <Text style={st.h1}>{editId ? 'Edit listing' : 'Add Listing'}</Text>
          <Text style={st.sub}>
            {!user ? 'Owners, agents and builders can list a property. Fill in the details; you sign in or create a free account when you submit.'
              : user.admin ? 'As administrator, your listing goes live straight away.'
              : editId ? 'After you save, the administrator checks the changes before they show to everyone.'
              : 'Your listing goes to the administrator first. Once it is published, everyone can see it.'}
            {editId && review ? ` Status now: ${review === 'published' ? 'live' : review === 'pending' ? 'waiting for review' : 'not approved'}.` : ''}
          </Text>
          {loadingEdit ? <ActivityIndicator color={C.red} style={{ marginTop: 20 }} /> : null}
          {editErr ? <Empty>{editErr}</Empty> : null}

          {/* Steps: done ones show a tick and can be opened again. */}
          <View style={st.steps}>
            {STEPS.map((s, i) => {
              const done = i < page, here = i === page;
              const open = i < page || STEPS.slice(0, i).every((_, k) => !missing(k));
              return (
                <Pressable key={s} onPress={() => open && goTo(i)} disabled={!open || here} style={st.stepItem}
                  accessibilityRole="tab" accessibilityState={{ selected: here }} accessibilityLabel={`Step ${i + 1}: ${s}`}>
                  <View style={[st.dot, done && st.dotDone, here && st.dotHere]}>
                    {done ? <Ionicons name="checkmark" size={16} color={C.white} />
                      : <Text style={[st.dotTxt, here && { color: C.white }]}>{i + 1}</Text>}
                  </View>
                  <Text style={[st.stepTxt, (here || done) && { color: C.ink, fontFamily: F.m }]} numberOfLines={2}>{s}</Text>
                  {i < STEPS.length - 1 ? <View style={[st.bar, done && { backgroundColor: C.ok }]} /> : null}
                </Pressable>
              );
            })}
          </View>
          <Text style={st.stepOf}>Step {page + 1} of {STEPS.length}</Text>

          {page === 0 && <Panel style={{ marginTop: 10 }}>
            <Text style={st.h2}>Description</Text>
            <Field label="Property title" value={f.name} onChangeText={t => set({ name: t })} placeholder="e.g. 2 BHK apartment in Porur" />
            <Field label="Builder / owner name" unit="optional" value={f.builder} onChangeText={t => set({ builder: t })} />
            <Field label="Description" unit="optional" value={f.desc} onChangeText={t => set({ desc: t })} multiline />
            <View style={st.row}>
              <Select<Cat> label="Category" value={f.type} onChange={v => set({ type: v })}
                options={[{ v: 'Apartment', label: 'Apartment' }, { v: 'Independent House', label: 'Independent house' }, { v: 'Villa', label: 'Villa' }, { v: 'Plot', label: 'Land / plot' }]} />
              <Select label="Status" value={f.status} onChange={v => set({ status: v })}
                options={[{ v: 'Ready', label: 'Ready to move' }, { v: '2027', label: 'Possession 2027' }, { v: '2028', label: 'Possession 2028' }, { v: '2029', label: 'Possession 2029' }]} />
            </View>
            <Label>Listing type</Label>
            <Seg<ListingType> options={[{ v: 'New Booking', label: 'New booking' }, { v: 'Resale', label: 'Resale' }]} value={f.listing} onChange={v => set({ listing: v })} />
          </Panel>}

          {page === 1 && <Panel style={{ marginTop: 10 }}>
            <Text style={st.h2}>Location</Text>
            <View style={st.row}>
              <Field label="City" value={f.city} onChangeText={t => set({ city: t })} />
              <Field label="Area / locality" value={f.area} onChangeText={t => set({ area: t })} />
            </View>
            {areasIn(f.city.trim()).length ? (
              <Chips>{areasIn(f.city.trim()).slice(0, 12).map(a => <Chip key={a} label={a} on={f.area === a} onPress={() => set({ area: a })} />)}</Chips>
            ) : cities.length ? (
              <Chips>{cities.slice(0, 8).map(c => <Chip key={c.name} label={c.name} on={f.city === c.name} onPress={() => set({ city: c.name })} />)}</Chips>
            ) : null}
            <View style={st.row}>
              <Field label="Street address" unit="optional" value={f.address} onChangeText={t => set({ address: t })} />
              <Field label="Pin code" unit="optional" keyboardType="number-pad" value={f.zip} onChangeText={t => set({ zip: digits(t).slice(0, 6) })} style={{ maxWidth: 160 }} />
            </View>
          </Panel>}

          {page === 2 && <>
          <Panel style={{ marginTop: 10 }}>
            <Text style={st.h2}>Price and size</Text>
            <View style={[st.row, { alignItems: 'flex-end' }]}>
              {f.type !== 'Plot' && <Field label="BHK" keyboardType="number-pad" value={f.bhk} onChangeText={t => set({ bhk: digits(t).slice(0, 1) })} style={{ maxWidth: 90 }} />}
              {f.type !== 'Plot' && <Field label="Baths" keyboardType="number-pad" value={f.baths} onChangeText={t => set({ baths: digits(t).slice(0, 1) })} style={{ maxWidth: 90 }} />}
              <Field label={f.type === 'Plot' ? 'Plot size' : 'Built-up area'} unit="ft²" keyboardType="number-pad" value={f.sqft} onChangeText={t => set({ sqft: digits(t) })} />
              <Field label="Price" unit="₹ lakh" keyboardType="decimal-pad" value={f.price} onChangeText={t => set({ price: t.replace(/[^\d.]/g, '') })} />
            </View>
            {+f.price && +f.sqft ? <Note>That is about ₹{Math.round((+f.price * 1e5) / +f.sqft).toLocaleString('en-IN')} per ft².</Note> : null}
          </Panel>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Amenities</Text>
            <Chips>{Object.entries(AM).map(([k, a]) => <Chip key={k} label={a.label} on={f.amen.includes(k)} onPress={() => set({ amen: f.amen.includes(k) ? f.amen.filter(x => x !== k) : [...f.amen, k] })} />)}</Chips>
          </Panel>
          </>}

          {page === 3 && <>
          <Panel style={{ marginTop: 10 }}>
            <Text style={st.h2}>Photos</Text>
            <View style={st.photos}>
              {f.photos.map((ph, i) => (
                <View key={ph.uri}>
                  <Image source={{ uri: ph.uri }} style={st.photo} />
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
            <Note>Up to 8 photos, JPEG or PNG, under 8 MB each. The first one is the cover.</Note>
          </Panel>

          <Panel style={{ marginTop: 16 }}>
            <Text style={st.h2}>Check your listing</Text>
            {([
              ['Description', `${f.name.trim()} · ${f.type === 'Plot' ? 'Land / plot' : f.type} · ${f.listing === 'Resale' ? 'Resale' : 'New booking'} · ${f.status === 'Ready' ? 'Ready to move' : `Possession ${f.status}`}`, 0],
              ['Location', [f.area.trim(), f.city.trim(), f.zip].filter(Boolean).join(', '), 1],
              ['Price and size', `${f.type !== 'Plot' && +f.bhk ? `${f.bhk} BHK · ` : ''}${f.sqft} ft² · ₹${f.price} lakh${f.amen.length ? ` · ${f.amen.length} amenit${f.amen.length === 1 ? 'y' : 'ies'}` : ''}`, 2],
            ] as [string, string, number][]).map(([h, v, i]) => (
              <View key={h} style={st.sum}>
                <View style={{ flex: 1 }}>
                  <Text style={st.sumH}>{h}</Text>
                  <Text style={st.sumV}>{v}</Text>
                </View>
                <Pressable onPress={() => goTo(i)} accessibilityRole="button" accessibilityLabel={`Change ${h}`}>
                  <Text style={st.change}>Change</Text>
                </Pressable>
              </View>
            ))}
          </Panel>
          </>}

          {stepErr ? <Text style={st.err}>{stepErr}</Text> : null}

          {page === STEPS.length - 1 && needSignIn && !signedIn ? (
            <View style={st.signin}>
              <Text style={st.h2}>One last step: sign in to submit</Text>
              <Text style={[st.sub, { fontSize: 14 }]}>
                Log in, or create a free account. Your details and photos stay filled in, and the listing is sent as soon as you are signed in.
                Afterwards you can see, edit or delete it in Account.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
                <Btn title="Log in and submit" onPress={() => router.push({ pathname: '/login', params: { back: '1' } })} />
                <Btn title="Register and submit" kind="outline" onPress={() => router.push('/register')} />
              </View>
            </View>
          ) : null}
          <View style={st.nav}>
            {page > 0 ? <Btn kind="outline" title="Back" icon="arrow-back" onPress={() => goTo(page - 1)} disabled={!!step} style={{ flex: 1 }} /> : null}
            {page < STEPS.length - 1
              ? <Btn title={`Next: ${STEPS[page + 1]}`} onPress={next} disabled={loadingEdit || !!editErr} style={{ flex: 2 }} />
              : <Btn title={step || (editId ? 'Save changes' : signedIn ? 'Submit listing' : 'Continue to submit')} onPress={submit} disabled={!!step || loadingEdit || !!editErr} style={{ flex: 2 }} />}
          </View>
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
  steps: { flexDirection: 'row', marginTop: 20 },
  stepItem: { flex: 1, alignItems: 'center' },
  dot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: C.line, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  dotHere: { borderColor: C.red, backgroundColor: C.red },
  dotDone: { borderColor: C.ok, backgroundColor: C.ok },
  dotTxt: { fontSize: 14, fontFamily: F.b, color: C.mute },
  stepTxt: { fontSize: 12, fontFamily: F.r, color: C.mute, marginTop: 6, textAlign: 'center' },
  bar: { position: 'absolute', top: 15, left: '50%', right: '-50%', height: 2, backgroundColor: C.line },
  stepOf: { fontSize: 13, fontFamily: F.m, color: C.mute, marginTop: 14 },
  nav: { flexDirection: 'row', gap: 10, marginTop: 20 },
  err: { color: C.red, fontFamily: F.m, fontSize: 14, marginTop: 14 },
  sum: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  sumH: { fontSize: 13, fontFamily: F.m, color: C.mute },
  sumV: { fontSize: 15, fontFamily: F.r, color: C.ink, marginTop: 2 },
  change: { fontSize: 14, fontFamily: F.m, color: C.red },
  signin: { marginTop: 20, padding: 16, borderRadius: 6, borderWidth: 1, borderColor: C.red, backgroundColor: '#fff5f6' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  photo: { width: 104, height: 78, borderRadius: 4 },
  addPhoto: { borderWidth: 1, borderStyle: 'dashed', borderColor: C.mute, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  addTxt: { fontSize: 12, fontFamily: F.r, color: C.mute, marginTop: 2 },
  rm: { position: 'absolute', right: 4, top: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
});
