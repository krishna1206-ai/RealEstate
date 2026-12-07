import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  ApiError, apiLeadStatus, apiLeads, apiPending, apiReview, apiSetStaff, apiUsers, AppUser, LEAD_STATUSES, LeadRow, Pending,
} from '../src/api';
import ListStatus from '../src/components/ListStatus';
import { matchColor } from '../src/components/PropertyCard';
import Photo from '../src/components/Photo';
import { Btn, Chip, Chips, Empty, Page, Seg, Wrap } from '../src/components/ui';
import { openUrl } from '../src/contact';
import { amenCode, Cat, COMPANY, Enquiry, ListingType, Requirement, stockPhoto } from '../src/data';
import { budgetTxt, fits, needTxt, nice, placeTxt, priceRange } from '../src/match';
import { ask, notify } from '../src/notify';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

type Tab = 'overview' | 'leads' | 'listings' | 'users';

interface Lead {
  key: string;
  serverId?: number;
  kind: 'Requirement' | Enquiry['kind'];
  name: string;
  phone: string;
  email?: string;
  at: string;
  status: string;
  req?: Requirement;
  enq?: Enquiry;
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const list = (v: unknown) => (Array.isArray(v) ? v.map(str) : []);

const reqFromRow = (d: LeadRow): Requirement => ({
  id: String(d.id), name: str(d.name), phone: str(d.phone), city: str(d.city), areas: list(d.areas), min: +str(d.min) || 0, max: +str(d.max) || 0,
  bhk: str(d.bhk), type: (str(d.type) || 'Any') as 'Any' | Cat, listing: (str(d.listing) || 'Any') as 'Any' | ListingType, sqft: +str(d.sqft) || 0,
  poss: str(d.poss) || 'Any', amen: list(d.amen).map(a => amenCode(a)).filter((a): a is string => !!a), at: d.at, mine: false, status: d.status,
});
const enqFromRow = (d: LeadRow): Enquiry => ({
  kind: (str(d.kind) || 'Enquiry') as Enquiry['kind'], name: str(d.name), phone: str(d.phone), email: str(d.email), pid: +str(d.pid) || null,
  day: str(d.day), time: str(d.time), msg: str(d.msg), at: d.at, status: d.status,
});

const digits = (p: string) => p.replace(/\D/g, '');
const call = (phone: string) => Linking.openURL(`tel:${digits(phone)}`).catch(() => {});
const whatsapp = (phone: string, name: string) => {
  const d = digits(phone);
  openUrl(`https://wa.me/${d.length === 10 ? '91' + d : d}?text=${encodeURIComponent(`Hello ${name}, this is ${COMPANY.name}.`)}`);
};

export default function Admin() {
  const router = useRouter();
  const store = useStore();
  const { user, token, demo, props, state, byId, mode, refresh, logout, reviewLocal, setLocalStatus } = store;
  const [tab, setTab] = useState<Tab>('overview');
  const [serverLeads, setServerLeads] = useState<Lead[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [kind, setKind] = useState<'all' | 'req' | 'enq'>('all');
  const [only, setOnly] = useState('');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    if (!token || demo || !user?.staff) return;
    setBusy(true); setErr('');
    try {
      const [l, p, u] = await Promise.all([apiLeads(token), apiPending(token), apiUsers(token)]);
      setServerLeads([
        ...l.requirements.map(d => { const r = reqFromRow(d); return { key: 'r' + d.id, serverId: d.id, kind: 'Requirement' as const, name: r.name, phone: r.phone, email: str(d.email), at: d.at, status: d.status, req: r }; }),
        ...l.enquiries.map(d => { const e = enqFromRow(d); return { key: 'e' + d.id, serverId: d.id, kind: e.kind, name: e.name, phone: e.phone, email: e.email, at: d.at, status: d.status, enq: e }; }),
      ].sort((a, b) => b.at.localeCompare(a.at) || (b.serverId ?? 0) - (a.serverId ?? 0)));
      setPending(p);
      setUsers(u);
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not load the admin data.');
    } finally {
      setBusy(false);
    }
  }, [token, demo, user?.staff]);
  useEffect(() => { load(); }, [load]);

  // In demo mode the leads are the ones entered on this device.
  const leads: Lead[] = useMemo(() => {
    if (!demo) return serverLeads;
    const s = state.leadStatus;
    return [
      ...state.reqs.map(r => ({ key: r.id, kind: 'Requirement' as const, name: r.name, phone: r.phone, at: r.at, status: s[r.id] ?? 'New', req: r })),
      ...state.enq.map((e, i) => { const k = e.id ?? `e${i}`; return { key: k, kind: e.kind, name: e.name, phone: e.phone, email: e.email, at: e.at, status: s[k] ?? 'New', enq: e }; }),
    ].sort((a, b) => b.at.localeCompare(a.at));
  }, [demo, serverLeads, state.reqs, state.enq, state.leadStatus]);

  const reviewList: Pending[] = useMemo(
    () => (demo ? state.mine.filter(m => m.review === 'pending').map(m => ({ p: m.p, sub: { username: m.by, mobile: '', email: '', builder: m.p.builder, status: '' } })) : pending),
    [demo, state.mine, pending],
  );

  if (!user || !user.staff) {
    return (
      <Page>
        <Stack.Screen options={{ title: 'Admin' }} />
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>{user ? 'This account is not an admin or staff account.' : 'Sign in with an admin account to open the admin panel.'}</Empty>
          <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { next: '/admin' } })} style={{ alignSelf: 'flex-start', marginTop: 16 }} />
        </Wrap>
      </Page>
    );
  }

  const setStatus = async (l: Lead, status: string) => {
    if (demo) return setLocalStatus(l.key, status);
    if (!token || !l.serverId) return;
    try {
      await apiLeadStatus(token, l.serverId, status);
      setServerLeads(xs => xs.map(x => (x.key === l.key ? { ...x, status } : x)));
    } catch (e) {
      notify('Could not update', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const review = async (item: Pending, action: 'publish' | 'reject') => {
    if (demo) return reviewLocal(item.p.id, action === 'publish' ? 'live' : 'rejected');
    if (!token) return;
    try {
      await apiReview(token, item.p.id, action);
      setPending(xs => xs.filter(x => x.p.id !== item.p.id));
      if (action === 'publish') refresh();
      notify(action === 'publish' ? 'Published' : 'Rejected', action === 'publish'
        ? `${item.p.name} is now live on the website and in the app.`
        : `${item.p.name} was moved to the Trash in WordPress.`);
    } catch (e) {
      notify('Could not update', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const toggleStaff = async (u: AppUser) => {
    if (!token) return;
    try {
      const nu = await apiSetStaff(token, u.id, !u.staff);
      setUsers(xs => xs.map(x => (x.id === u.id ? { ...x, ...nu } : x)));
    } catch (e) {
      notify('Could not update', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  const fresh = leads.filter(l => l.status === 'New').length;
  const shownLeads = leads.filter(l => (kind === 'all' || (kind === 'req') === (l.kind === 'Requirement')) && (!only || l.status === only));
  const term = q.trim().toLowerCase();
  const found = term ? props.filter(p => `${p.name} ${p.area} ${p.city} ir${p.id}`.toLowerCase().includes(term)).slice(0, 30) : [];

  const leadCard = (l: Lead) => {
    const f = l.req ? fits(l.req, props) : [];
    const p = l.enq?.pid != null ? byId(l.enq.pid) : undefined;
    return (
      <View key={l.key} style={st.card}>
        <View style={st.row}>
          <Text style={[st.kind, l.kind === 'Site visit' && { color: C.red }]}>{l.kind}</Text>
          <Text style={st.date}>{nice(l.at)}</Text>
        </View>
        <Text style={st.who}>{l.name || 'No name'}</Text>
        <View style={[st.row, { justifyContent: 'flex-start', gap: 8, marginTop: 6 }]}>
          <Pressable onPress={() => call(l.phone)} style={st.act}><Ionicons name="call-outline" size={16} color={C.ink} /><Text style={st.actTxt}>{l.phone}</Text></Pressable>
          <Pressable onPress={() => whatsapp(l.phone, l.name)} style={st.act} accessibilityLabel="WhatsApp"><Ionicons name="logo-whatsapp" size={16} color={C.ok} /></Pressable>
        </View>
        {l.email ? <Text style={st.meta}>{l.email}</Text> : null}
        {l.req ? <Text style={st.meta}>{needTxt(l.req)} · {budgetTxt(l.req)}</Text> : null}
        {l.enq?.kind === 'Site visit' ? <Text style={[st.meta, { color: C.red }]}>Visit: {l.enq.day}, {l.enq.time}</Text> : null}
        {p ? <Pressable onPress={() => router.push(`/properties/${p.id}`)}><Text style={[st.meta, { color: C.red }]}>{p.name}, {placeTxt(p)}</Text></Pressable> : null}
        {l.enq?.msg ? <Text style={[st.meta, { color: C.ink }]}>“{l.enq.msg}”</Text> : null}
        {l.req ? (
          f.length ? (
            <Pressable onPress={() => router.push(`/properties/${f[0].p.id}`)} style={st.best}>
              <Text style={st.bestT} numberOfLines={1}>Best: {f[0].p.name}</Text>
              <Text style={[st.pill, { color: matchColor(f[0].m.s) }]}>{f[0].m.s}% · {f.length} fit</Text>
            </Pressable>
          ) : <Text style={st.meta}>No fitting listing yet</Text>
        ) : null}
        <Chips>{LEAD_STATUSES.map(s => <Chip key={s} label={s} on={l.status === s} onPress={() => setStatus(l, s)} />)}</Chips>
      </View>
    );
  };

  const stats: [number, string, Tab][] = [
    [fresh, 'New leads to call', 'leads'],
    [leads.length, 'All leads', 'leads'],
    [reviewList.length, 'Listings to review', 'listings'],
    [props.length, 'Listings live', 'listings'],
    ...(demo ? [] : ([[users.length, 'Registered users', 'users']] as [number, string, Tab][])),
  ];

  return (
    <Page>
      <Stack.Screen options={{ title: 'Admin' }} />
      <Wrap style={{ paddingTop: 20, paddingBottom: 40 }}>
        <View style={st.head}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={st.h1}>Admin panel</Text>
            <Text style={st.sub}>Signed in as {user.name || user.username}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn small title="Add Listing" icon="add" onPress={() => router.push('/property-submit-front')} />
            {!demo && <Btn small kind="outline" title={busy ? 'Loading…' : 'Refresh'} icon="refresh" onPress={load} disabled={busy} />}
            <Btn small kind="outline" title="Log out" onPress={() => { logout(); router.replace('/'); }} />
          </View>
        </View>

        {demo ? (
          <View style={st.demo}>
            <Ionicons name="information-circle" size={20} color={C.amber} />
            <Text style={st.demoTxt}>
              Demo mode. The website does not have the app plugin yet, so this panel shows only the requirements, enquiries and listings entered on this device.
              Install the plugin on {COMPANY.website.replace('https://', '')} to see every customer's leads here. The demo login then switches off.
            </Text>
          </View>
        ) : null}
        {err ? <Text style={st.err}>{err}</Text> : null}

        <View style={{ marginVertical: 16 }}>
          <Seg<Tab> value={tab} onChange={setTab} options={[
            { v: 'overview', label: 'Overview' }, { v: 'leads', label: `Leads (${leads.length})` },
            { v: 'listings', label: `Listings${reviewList.length ? ` (${reviewList.length})` : ''}` }, { v: 'users', label: 'Users' },
          ]} />
        </View>
        <ListStatus />
        {busy && !leads.length ? <ActivityIndicator color={C.red} style={{ marginBottom: 16 }} /> : null}

        {tab === 'overview' && (
          <>
            <View style={st.stats}>
              {stats.map(([n, t, to]) => (
                <Pressable key={t} style={st.stat} onPress={() => setTab(to)}>
                  <Text style={st.n}>{n}</Text>
                  <Text style={st.t}>{t}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={st.h2}>Latest leads</Text>
            {leads.length ? <View style={st.grid}>{leads.slice(0, 4).map(leadCard)}</View> : <Empty>No leads yet. Requirements and enquiries from customers appear here.</Empty>}
            <Text style={st.meta}>Listings source: {mode === 'plugin' ? 'website with the app plugin' : 'website public data (no prices until the plugin is installed)'}.</Text>
          </>
        )}

        {tab === 'leads' && (
          <>
            <View style={{ gap: 10, marginBottom: 14 }}>
              <Seg<'all' | 'req' | 'enq'> value={kind} onChange={setKind} options={[{ v: 'all', label: 'All' }, { v: 'req', label: 'Requirements' }, { v: 'enq', label: 'Enquiries & visits' }]} />
              <Chips>{['', ...LEAD_STATUSES].map(s => <Chip key={s || 'any'} label={s || 'Any status'} on={only === s} onPress={() => setOnly(s)} />)}</Chips>
            </View>
            {shownLeads.length ? <View style={st.grid}>{shownLeads.map(leadCard)}</View> : <Empty>No leads match.</Empty>}
          </>
        )}

        {tab === 'listings' && (
          <>
            <Text style={st.h2}>Waiting for review</Text>
            {reviewList.length ? (
              <View style={st.grid}>
                {reviewList.map(item => (
                  <View key={item.p.id} style={st.card}>
                    <Photo uri={item.p.photos[0] || item.p.img} fallback={[stockPhoto(item.p.type)]} style={st.img} />
                    <Text style={st.who}>{item.p.name}</Text>
                    <Text style={st.meta}>{placeTxt(item.p)} · {priceRange(item.p)} · {item.p.type}</Text>
                    <Text style={st.meta}>By {item.sub.username || 'unknown'}{item.sub.mobile ? ` · ${item.sub.mobile}` : ''}{item.sub.builder ? ` · ${item.sub.builder}` : ''}</Text>
                    {item.p.desc ? <Text style={[st.meta, { color: C.ink }]} numberOfLines={3}>{item.p.desc}</Text> : null}
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                      <Btn small title="Publish" icon="checkmark" onPress={() => review(item, 'publish')} style={{ flex: 1 }} />
                      <Btn small kind="outline" title="Reject" onPress={() => ask('Reject this listing?', item.p.name, 'Reject', () => review(item, 'reject'))} style={{ flex: 1 }} />
                    </View>
                  </View>
                ))}
              </View>
            ) : <Empty>Nothing to review. Listings that owners and agents submit from the app appear here before they go live.</Empty>}

            {demo && state.mine.some(m => m.review === 'live') ? (
              <>
                <Text style={st.h2}>Added on this device</Text>
                {state.mine.filter(m => m.review === 'live').map(m => (
                  <View key={m.p.id} style={st.line}>
                    <Pressable style={{ flex: 1 }} onPress={() => router.push(`/properties/${m.p.id}`)}>
                      <Text style={st.lineT}>{m.p.name}</Text>
                      <Text style={st.meta}>{placeTxt(m.p)} · {priceRange(m.p)} · added {nice(m.at)}</Text>
                    </Pressable>
                    <Btn small kind="outline" title="Remove" onPress={() => ask('Remove this listing?', m.p.name, 'Remove', () => reviewLocal(m.p.id, 'rejected'))} />
                  </View>
                ))}
              </>
            ) : null}

            <Text style={st.h2}>Find a listing</Text>
            <TextInput value={q} onChangeText={setQ} placeholder={`Search ${props.length} listings by name, place or ref`} placeholderTextColor={C.mute} style={st.search} />
            {found.map(p => (
              <View key={p.id} style={st.line}>
                <Pressable style={{ flex: 1 }} onPress={() => router.push(`/properties/${p.id}`)}>
                  <Text style={st.lineT}>{p.name}</Text>
                  <Text style={st.meta}>IR{p.id} · {placeTxt(p)} · {priceRange(p)}</Text>
                </Pressable>
                {p.link ? <Btn small kind="outline" title="Website" icon="open-outline" onPress={() => openUrl(p.link)} /> : null}
              </View>
            ))}
            {term && !found.length ? <Empty>No listing matches “{q}”.</Empty> : null}
          </>
        )}

        {tab === 'users' && (
          demo ? (
            <Empty>Customer, owner and agent accounts are kept on the website, so they appear here once the plugin is installed. You can then give staff access to your team from this screen.</Empty>
          ) : users.length ? (
            <>
              <Text style={st.meta}>Staff can open this admin panel. {user.admin ? 'Tap a switch to change it.' : 'Only administrators can change it.'}</Text>
              {users.map(u => (
                <View key={u.id} style={st.line}>
                  <View style={{ flex: 1 }}>
                    <Text style={st.lineT}>{u.name || u.username}{u.admin ? ' · Administrator' : ''}</Text>
                    <Text style={st.meta}>{[u.role, u.email, u.mobile, `joined ${nice(u.registered)}`].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {user.admin && !u.admin && u.id !== user.id ? (
                    <Pressable onPress={() => toggleStaff(u)} style={[st.toggle, u.staff && st.toggleOn]} accessibilityRole="switch" accessibilityState={{ checked: u.staff }}>
                      <Text style={[st.toggleTxt, u.staff && { color: C.white }]}>{u.staff ? 'Staff' : 'Not staff'}</Text>
                    </Pressable>
                  ) : <Text style={st.tag}>{u.staff ? 'Staff' : ''}</Text>}
                </View>
              ))}
            </>
          ) : <Empty>No users yet.</Empty>
        )}
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink },
  h2: { fontSize: 18, fontFamily: F.b, color: C.ink, marginTop: 22, marginBottom: 10 },
  sub: { fontSize: 14, fontFamily: F.r, color: C.text, marginTop: 2 },
  demo: { flexDirection: 'row', gap: 10, marginTop: 14, padding: 12, borderRadius: 6, borderWidth: 1, borderColor: '#f0d49a', backgroundColor: '#fff8e6' },
  demoTxt: { flex: 1, fontSize: 14, fontFamily: F.r, color: C.ink, lineHeight: 20 },
  err: { color: C.red, fontFamily: F.m, fontSize: 14, marginTop: 12 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  stat: { flexGrow: 1, flexBasis: 150, backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14 },
  n: { fontSize: 28, fontFamily: F.b, color: C.ink },
  t: { fontSize: 13, fontFamily: F.r, color: C.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexGrow: 1, flexBasis: 320, maxWidth: 560, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14, backgroundColor: C.bg },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kind: { fontSize: 12, fontFamily: F.b, color: C.mute, textTransform: 'uppercase' },
  date: { fontSize: 12, fontFamily: F.r, color: C.mute },
  who: { fontSize: 17, fontFamily: F.b, color: C.ink, marginTop: 4 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 10, height: 34 },
  actTxt: { fontSize: 14, fontFamily: F.m, color: C.ink },
  meta: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 6 },
  best: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, backgroundColor: C.soft, borderRadius: 4, padding: 10 },
  bestT: { fontSize: 14, fontFamily: F.m, color: C.ink, flex: 1 },
  pill: { fontSize: 13, fontFamily: F.b },
  img: { width: '100%', height: 150, borderRadius: 4, marginBottom: 8, backgroundColor: C.soft },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line },
  lineT: { fontSize: 15, fontFamily: F.m, color: C.ink },
  search: { minHeight: 46, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 12, fontSize: 16, fontFamily: F.r, color: C.ink, marginBottom: 6 },
  toggle: { borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  toggleOn: { backgroundColor: C.ok, borderColor: C.ok },
  toggleTxt: { fontSize: 13, fontFamily: F.m, color: C.ink },
  tag: { fontSize: 13, fontFamily: F.m, color: C.ok },
});
