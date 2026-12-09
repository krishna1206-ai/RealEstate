import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  ApiError, apiAdminListings, apiDeleteLead, apiDeleteListing, apiDeleteUser, apiLeadStatus, apiLeads, apiSetListing, apiSetUser, apiStats,
  apiSyncNow, apiSyncStatus, apiUsers, AppUser, LEAD_STATUSES, ServerEnquiry, ServerRequirement, Stats, SyncInfo,
} from '../src/api';
import ListStatus from '../src/components/ListStatus';
import { matchColor } from '../src/components/PropertyCard';
import Photo from '../src/components/Photo';
import { Btn, Chip, Chips, Empty, Page, Seg, Wrap } from '../src/components/ui';
import { openUrl } from '../src/contact';
import { amenCode, COMPANY, Enquiry, Property, Requirement, Review, Role, stockPhoto } from '../src/data';
import { budgetTxt, fits, needTxt, nice, placeTxt, priceRange } from '../src/match';
import { ask, notify } from '../src/notify';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

type Tab = 'overview' | 'leads' | 'listings' | 'users';
/** Listing filter: a review status, all, or live listings missing a price, size or photo. */
type ListFilter = Review | '' | 'missing';

/** What a listing lacks that buyers look for first. */
const missingOf = (p: Property) => [
  !p.configs.some(c => c.price) && !p.rate ? 'price' : '',
  !p.configs.some(c => c.sqft) ? 'size' : '',
  !p.photos.length ? 'photo' : '',
].filter(Boolean);
type Table = 'requirements' | 'enquiries';

interface Lead {
  key: string;
  serverId?: string;
  table: Table;
  kind: 'Requirement' | Enquiry['kind'];
  name: string;
  phone: string;
  email?: string;
  at: string;
  status: string;
  req?: Requirement;
  enq?: Enquiry;
}

const reqLead = (d: ServerRequirement): Lead => {
  const req: Requirement = { ...d, amen: d.amen.map(a => amenCode(a)).filter((a): a is string => !!a), mine: false };
  return { key: 'r' + d.id, serverId: d.id, table: 'requirements', kind: 'Requirement', name: d.name, phone: d.phone, email: d.email, at: d.at, status: d.status, req };
};
const enqLead = (d: ServerEnquiry): Lead =>
  ({ key: 'e' + d.id, serverId: d.id, table: 'enquiries', kind: d.kind, name: d.name, phone: d.phone, email: d.email, at: d.at, status: d.status, enq: d });

const digits = (p: string) => p.replace(/\D/g, '');
const call = (phone: string) => Linking.openURL(`tel:${digits(phone)}`).catch(() => {});
const whatsapp = (phone: string, name: string) => {
  const d = digits(phone);
  openUrl(`https://wa.me/${d.length === 10 ? '91' + d : d}?text=${encodeURIComponent(`Hello ${name}, this is ${COMPANY.name}.`)}`);
};
const failed = (e: unknown) => notify('Could not update', e instanceof Error ? e.message : 'Please try again.');

const REVIEW: Record<Review, [string, string]> = { published: ['Live', C.ok], pending: ['Waiting for review', C.amber], rejected: ['Not approved', C.red] };
const ROLES: Role[] = ['Buyer', 'Owner', 'Agent', 'Builder'];

export default function Admin() {
  const router = useRouter();
  const { user, token, demo, props, state, byId, mode, refresh, logout, reviewLocal, setLocalStatus } = useStore();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<Stats | null>(null);
  const [serverLeads, setServerLeads] = useState<Lead[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [kind, setKind] = useState<'all' | 'req' | 'enq'>('all');
  const [only, setOnly] = useState('');
  // listings tab
  const [lStatus, setLStatus] = useState<ListFilter>('pending');
  const [q, setQ] = useState('');
  const [list, setList] = useState<Property[]>([]);
  const [total, setTotal] = useState(0);
  const [listBusy, setListBusy] = useState(false);
  const [sync, setSync] = useState<SyncInfo | null>(null);
  const [syncing, setSyncing] = useState(false);

  const live = !!token && !demo && !!user?.staff;
  /** Only an administrator publishes, rejects or unpublishes listings; staff can edit, feature and delete. */
  const isAdmin = !!user?.admin;

  const load = useCallback(async () => {
    if (!live || !token) return;
    setBusy(true); setErr('');
    try {
      const [s, l, u, sy] = await Promise.all([
        apiStats(token), apiLeads(token), user?.admin ? apiUsers(token) : Promise.resolve([] as AppUser[]), apiSyncStatus(token).catch(() => null),
      ]);
      setStats(s);
      setSync(sy);
      setServerLeads([...l.requirements.map(reqLead), ...l.enquiries.map(enqLead)]
        .sort((a, b) => b.at.localeCompare(a.at) || +(b.serverId ?? 0) - +(a.serverId ?? 0)));
      setUsers(u);
    } catch (e) {
      setErr(e instanceof ApiError && e.noServer ? '' : e instanceof Error ? e.message : 'Could not load the admin data.');
    } finally {
      setBusy(false);
    }
  }, [live, token, user?.admin]);

  /** First page of a filter, or the next page when more is true. */
  const loadList = useCallback(async (status: ListFilter, term: string, more = false, have = 0) => {
    if (!live || !token) return;
    setListBusy(true);
    try {
      const r = await apiAdminListings(token, { status, q: term.trim(), offset: more ? have : 0 });
      setTotal(r.total);
      setList(xs => (more ? [...xs, ...r.items.filter(p => !xs.some(x => x.id === p.id))] : r.items));
    }
    catch (e) { setErr(e instanceof Error ? e.message : 'Could not load listings.'); }
    finally { setListBusy(false); }
  }, [live, token]);

  useFocusEffect(useCallback(() => { load(); loadList(lStatus, q); }, [load, loadList])); // eslint-disable-line react-hooks/exhaustive-deps

  // In demo mode the leads are the ones entered on this device.
  const leads: Lead[] = useMemo(() => {
    if (!demo) return serverLeads;
    const s = state.leadStatus;
    return [
      ...state.reqs.map(r => ({ key: r.id, table: 'requirements' as const, kind: 'Requirement' as const, name: r.name, phone: r.phone, at: r.at, status: s[r.id] ?? 'New', req: r })),
      ...state.enq.map((e, i) => { const k = e.id ?? `e${i}`; return { key: k, table: 'enquiries' as const, kind: e.kind, name: e.name, phone: e.phone, email: e.email, at: e.at, status: s[k] ?? 'New', enq: e }; }),
    ].sort((a, b) => b.at.localeCompare(a.at));
  }, [demo, serverLeads, state.reqs, state.enq, state.leadStatus]);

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

  /* ---------------------------------------------------------- lead actions */

  const setStatus = async (l: Lead, status: string) => {
    if (demo) return setLocalStatus(l.key, status);
    if (!token || !l.serverId) return;
    try {
      await apiLeadStatus(token, l.table, l.serverId, status);
      setServerLeads(xs => xs.map(x => (x.key === l.key ? { ...x, status } : x)));
    } catch (e) { failed(e); }
  };

  const delLead = (l: Lead) => ask('Delete this lead?', `${l.kind} from ${l.name || 'no name'}. This cannot be undone.`, 'Delete', async () => {
    if (!token || !l.serverId) return;
    try {
      await apiDeleteLead(token, l.table, l.serverId);
      setServerLeads(xs => xs.filter(x => x.key !== l.key));
    } catch (e) { failed(e); }
  });

  /* ---------------------------------------------------------- listing actions */

  const patchListing = async (p: Property, patch: { status?: Review; featured?: boolean }) => {
    if (!token) return;
    try {
      const np = await apiSetListing(token, p.id, patch);
      const leaves = lStatus === 'missing' ? np.review !== 'published' : !!lStatus && np.review !== lStatus;
      setList(xs => (leaves ? xs.filter(x => x.id !== p.id) : xs.map(x => (x.id === p.id ? np : x))));
      if (leaves) setTotal(n => n - 1);
      refresh(); load();
    } catch (e) { failed(e); }
  };

  const delListing = (p: Property) => ask('Delete this listing?', `${p.name} will be removed from the app. This cannot be undone.`, 'Delete', async () => {
    if (!token) return;
    try {
      await apiDeleteListing(token, p.id);
      setList(xs => xs.filter(x => x.id !== p.id));
      setTotal(n => n - 1);
      refresh(); load();
    } catch (e) { failed(e); }
  });

  const pickStatus = (s: ListFilter) => { setLStatus(s); loadList(s, q); };

  /* ---------------------------------------------------------- website sync */

  const syncNow = async () => {
    if (!token) return;
    setSyncing(true);
    try {
      const r = await apiSyncNow(token);
      setSync(r);
      refresh(); load(); loadList(lStatus, q);
      const n = r.added ?? 0;
      notify(n ? `${n} new listing${n === 1 ? '' : 's'} from the website` : 'Up to date',
        n ? `${r.newTitles?.join('\n') ?? ''}\n\nThey are live in the app now.` : 'Every listing on indiaresidential.com is already here.');
    } catch (e) { notify('Could not check the website', e instanceof Error ? e.message : 'Please try again.'); }
    finally { setSyncing(false); }
  };

  /* ---------------------------------------------------------- user actions */

  const patchUser = async (u: AppUser, patch: { staff?: boolean; admin?: boolean; role?: Role }) => {
    if (!token) return;
    try {
      const nu = await apiSetUser(token, u.id, patch);
      setUsers(xs => xs.map(x => (x.id === u.id ? nu : x)));
    } catch (e) { failed(e); }
  };

  const delUser = (u: AppUser) => ask('Delete this account?', `${u.username} will no longer be able to sign in. Their listings stay.`, 'Delete', async () => {
    if (!token) return;
    try {
      await apiDeleteUser(token, u.id);
      setUsers(xs => xs.filter(x => x.id !== u.id));
    } catch (e) { failed(e); }
  });

  /* ---------------------------------------------------------- pieces */

  const fresh = leads.filter(l => l.status === 'New').length;
  const shownLeads = leads.filter(l => (kind === 'all' || (kind === 'req') === (l.kind === 'Requirement')) && (!only || l.status === only));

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
          {!demo && <Pressable onPress={() => delLead(l)} style={[st.act, { marginLeft: 'auto' }]} accessibilityLabel="Delete lead"><Ionicons name="trash-outline" size={16} color={C.red} /></Pressable>}
        </View>
        {l.email ? <Text style={st.meta}>{l.email}</Text> : null}
        {l.req ? <Text style={st.meta}>{needTxt(l.req)} · {budgetTxt(l.req)}</Text> : null}
        {l.enq?.kind === 'Site visit' ? <Text style={[st.meta, { color: C.red }]}>Visit: {l.enq.day}, {l.enq.time}</Text>
          : l.enq?.day && l.enq.day !== 'Any day' ? <Text style={st.meta}>Call on: {l.enq.day}</Text> : null}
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

  const listingCard = (p: Property) => {
    const [label, color] = REVIEW[p.review ?? 'published'];
    return (
      <View key={p.id} style={st.card}>
        <Pressable onPress={() => router.push(`/properties/${p.id}`)}>
          <Photo uri={p.img} fallback={[p.imgAlt, stockPhoto(p.type)]} style={st.img} />
          <View style={st.row}>
            <Text style={[st.kind, { color }]}>{label}{p.featured ? ' · Featured' : ''}</Text>
            <Text style={st.date}>IR{p.id}</Text>
          </View>
          <Text style={st.who} numberOfLines={2}>{p.name}</Text>
          <Text style={st.meta}>{placeTxt(p)} · {priceRange(p)} · {p.type}</Text>
          <Text style={st.meta}>{p.owner ? `Added in the app by ${p.owner}` : p.link ? 'From indiaresidential.com' : 'No owner'} · added {nice(p.added)}</Text>
          {missingOf(p).length ? <Text style={[st.meta, { color: C.amber, fontFamily: F.m }]}>Missing: {missingOf(p).join(', ')}</Text> : null}
        </Pressable>
        <View style={st.btns}>
          {isAdmin && p.review !== 'published' && <Btn small title="Publish" icon="checkmark" onPress={() => patchListing(p, { status: 'published' })} />}
          {isAdmin && p.review === 'pending' && <Btn small kind="outline" title="Reject" onPress={() => ask('Reject this listing?', p.name, 'Reject', () => patchListing(p, { status: 'rejected' }))} />}
          {isAdmin && p.review === 'published' && <Btn small kind="outline" title="Unpublish" onPress={() => patchListing(p, { status: 'pending' })} />}
          <Btn small kind="outline" title={p.featured ? 'Unfeature' : 'Feature'} icon={p.featured ? 'star' : 'star-outline'} onPress={() => patchListing(p, { featured: !p.featured })} />
          <Btn small kind="outline" title="Edit" icon="create-outline" onPress={() => router.push({ pathname: '/property-submit-front', params: { id: String(p.id) } })} />
          {p.link && missingOf(p).length ? <Btn small kind="outline" title="Open on website" icon="open-outline" onPress={() => openUrl(p.link)} /> : null}
          <Btn small kind="outline" title="Delete" icon="trash-outline" onPress={() => delListing(p)} />
        </View>
      </View>
    );
  };

  const demoPending = state.mine.filter(m => m.review === 'pending');
  const tiles: [number, string, Tab, (() => void)?][] = demo
    ? [[fresh, 'New leads to call', 'leads'], [leads.length, 'All leads', 'leads'], [demoPending.length, 'Listings to review', 'listings'], [props.length, 'Listings live', 'listings']]
    : [
      [stats?.new_leads ?? fresh, 'New leads to call', 'leads'],
      [leads.length, 'All leads', 'leads'],
      [stats?.pending ?? 0, 'Listings to review', 'listings', () => pickStatus('pending')],
      [stats?.published ?? props.length, 'Listings live', 'listings', () => pickStatus('published')],
      ...(user.admin ? ([[stats?.users ?? users.length, 'Accounts', 'users']] as [number, string, Tab][]) : []),
    ];

  return (
    <Page>
      <Stack.Screen options={{ title: 'Admin' }} />
      <Wrap style={{ paddingTop: 20, paddingBottom: 40 }}>
        <View style={st.head}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={st.h1}>Admin panel</Text>
            <Text style={st.sub}>Signed in as {user.name || user.username}{user.admin ? ' · Administrator' : ' · Staff'}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            <Btn small title="Add Listing" icon="add" onPress={() => router.push('/property-submit-front')} />
            {!demo && <Btn small kind="outline" title={busy ? 'Loading…' : 'Refresh'} icon="refresh" onPress={() => { load(); loadList(lStatus, q); }} disabled={busy} />}
            <Btn small kind="outline" title="Log out" onPress={() => { logout(); router.replace('/'); }} />
          </View>
        </View>

        {state.session?.weak && (
          <Pressable onPress={() => router.push('/profile')} accessibilityRole="link" style={st.weak}>
            <Text style={st.weakText}>
              <Text style={{ fontFamily: F.b }}>Change your password. </Text>
              Your password is easy to guess, and this account can change every listing and lead. Tap here to set a new one.
            </Text>
          </Pressable>
        )}

        {demo ? (
          <View style={st.demo}>
            <Ionicons name="information-circle" size={20} color={C.amber} />
            <Text style={st.demoTxt}>
              Demo mode. This version of the app is not connected to the server, so this panel shows only the requirements, enquiries and listings entered on this device.
            </Text>
          </View>
        ) : null}
        {err ? <Text style={st.err}>{err}</Text> : null}

        <View style={{ marginVertical: 16 }}>
          <Seg<Tab> value={tab} onChange={setTab} options={[
            { v: 'overview', label: 'Overview' }, { v: 'leads', label: `Leads (${leads.length})` },
            { v: 'listings', label: 'Listings' }, ...(demo || user.admin ? [{ v: 'users' as const, label: 'Users' }] : []),
          ]} />
        </View>
        <ListStatus />
        {busy && !leads.length ? <ActivityIndicator color={C.red} style={{ marginBottom: 16 }} /> : null}

        {tab === 'overview' && (
          <>
            <View style={st.stats}>
              {tiles.map(([n, t, to, also]) => (
                <Pressable key={t} style={st.stat} onPress={() => { setTab(to); also?.(); }}>
                  <Text style={st.n}>{n}</Text>
                  <Text style={st.t}>{t}</Text>
                </Pressable>
              ))}
            </View>
            {!demo && (
              <View style={st.sync}>
                <Ionicons name="globe-outline" size={20} color={C.ink} />
                <View style={{ flex: 1, minWidth: 220 }}>
                  <Text style={st.lineT}>Listings from indiaresidential.com</Text>
                  <Text style={st.meta}>
                    {sync?.lastOk
                      ? `New and changed listings on the website come in on their own every ${sync.everyMinutes} minutes. Last checked ${new Date(sync.lastOk).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}${sync.added ? `: ${sync.added} new` : ''}.`
                      : 'New and changed listings on the website come in on their own.'}
                  </Text>
                  {sync?.error ? <Text style={[st.meta, { color: C.red }]}>Last check failed: {sync.error}</Text> : null}
                </View>
                <Btn small kind="outline" title={syncing || sync?.running ? 'Checking…' : 'Check website now'} icon="sync" onPress={syncNow} disabled={syncing} />
              </View>
            )}
            <Text style={st.h2}>Latest leads</Text>
            {leads.length ? <View style={st.grid}>{leads.slice(0, 4).map(leadCard)}</View> : <Empty>No leads yet. Requirements and enquiries from customers appear here.</Empty>}
            <Text style={st.meta}>Listings source: {mode === 'api' ? 'our server' : 'website public data (read-only, no prices)'}.</Text>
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

        {tab === 'listings' && !demo && (
          <>
            <View style={{ gap: 10, marginBottom: 14 }}>
              <Chips>
                {([['pending', `Waiting for review${stats?.pending ? ` (${stats.pending})` : ''}`], ['published', 'Live'], ['rejected', 'Not approved'], ['missing', 'Missing details'], ['', 'All']] as [ListFilter, string][])
                  .map(([v, label]) => <Chip key={v || 'all'} label={label} on={lStatus === v} onPress={() => pickStatus(v)} />)}
              </Chips>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput value={q} onChangeText={setQ} onSubmitEditing={() => loadList(lStatus, q)} returnKeyType="search"
                  placeholder="Search by name, city, area or ref number" placeholderTextColor={C.mute} style={[st.search, { flex: 1 }]} />
                <Btn small title="Search" icon="search" onPress={() => loadList(lStatus, q)} />
              </View>
            </View>
            {list.length ? (
              <Text style={[st.meta, { marginTop: 0, marginBottom: 10 }]}>
                {total.toLocaleString('en-IN')} {lStatus === 'published' ? 'live' : lStatus === 'pending' ? 'waiting for review' : lStatus === 'rejected' ? 'not approved' : lStatus === 'missing' ? 'live' : ''} listing{total === 1 ? '' : 's'}{lStatus === 'missing' ? ' without a price, size or photo' : ''}{q.trim() ? ` matching “${q.trim()}”` : ''}, newest first. Showing {list.length.toLocaleString('en-IN')}.
              </Text>
            ) : null}
            {lStatus === 'missing' && list.length ? (
              <Text style={[st.meta, { marginTop: 0, marginBottom: 12 }]}>
                Buyers skip listings with no price or photo. Fill them in on indiaresidential.com (the app picks the change up within 15 minutes),
                or tap Edit to fix them here; a price or size you set in the app is kept even when the website changes.
              </Text>
            ) : null}
            {list.length ? <View style={st.grid}>{list.map(listingCard)}</View>
              : !listBusy ? <Empty>{lStatus === 'pending' && !q ? 'Nothing to review. Listings that owners and agents add appear here before they go live.' : 'No listing matches.'}</Empty> : null}
            {listBusy ? <ActivityIndicator color={C.red} style={{ marginVertical: 16 }} /> : null}
            {!listBusy && list.length < total ? (
              <Btn kind="outline" title={`Show more (${(total - list.length).toLocaleString('en-IN')} more)`} onPress={() => loadList(lStatus, q, true, list.length)} style={{ alignSelf: 'center', marginTop: 20 }} />
            ) : null}
          </>
        )}

        {tab === 'listings' && demo && (
          <>
            <Text style={st.h2}>Waiting for review</Text>
            {demoPending.length ? (
              <View style={st.grid}>
                {demoPending.map(m => (
                  <View key={m.p.id} style={st.card}>
                    <Photo uri={m.p.photos[0] || m.p.img} fallback={[stockPhoto(m.p.type)]} style={st.img} />
                    <Text style={st.who}>{m.p.name}</Text>
                    <Text style={st.meta}>{placeTxt(m.p)} · {priceRange(m.p)} · by {m.by}</Text>
                    <View style={st.btns}>
                      <Btn small title="Publish" icon="checkmark" onPress={() => reviewLocal(m.p.id, 'live')} />
                      <Btn small kind="outline" title="Reject" onPress={() => reviewLocal(m.p.id, 'rejected')} />
                    </View>
                  </View>
                ))}
              </View>
            ) : <Empty>Nothing to review.</Empty>}
            <Text style={st.h2}>Added on this device</Text>
            {state.mine.some(m => m.review === 'live') ? state.mine.filter(m => m.review === 'live').map(m => (
              <View key={m.p.id} style={st.line}>
                <Pressable style={{ flex: 1 }} onPress={() => router.push(`/properties/${m.p.id}`)}>
                  <Text style={st.lineT}>{m.p.name}</Text>
                  <Text style={st.meta}>{placeTxt(m.p)} · {priceRange(m.p)} · added {nice(m.at)}</Text>
                </Pressable>
                <Btn small kind="outline" title="Remove" onPress={() => ask('Remove this listing?', m.p.name, 'Remove', () => reviewLocal(m.p.id, 'rejected'))} />
              </View>
            )) : <Empty>None yet. Use Add Listing to try it.</Empty>}
          </>
        )}

        {tab === 'users' && (
          demo ? (
            <Empty>Accounts are kept on the server, so they appear here once the app is connected to it.</Empty>
          ) : users.length ? (
            <>
              <Text style={st.meta}>Staff can open this panel and manage leads and listings. Administrators can also manage accounts.</Text>
              {users.map(u => {
                const me = u.id === user.id;
                return (
                  <View key={u.id} style={st.userRow}>
                    <View style={{ flex: 1, minWidth: 220 }}>
                      <Text style={st.lineT}>{u.name || u.username} <Text style={st.meta}>@{u.username}{me ? ' (you)' : ''}</Text></Text>
                      <Text style={st.meta}>{[u.email, u.mobile, `joined ${nice(u.registered)}`].filter(Boolean).join(' · ')}</Text>
                      <Chips>{ROLES.map(r => <Chip key={r} label={r} on={u.role === r} onPress={() => u.role !== r && patchUser(u, { role: r })} />)}</Chips>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Toggle on={u.staff} label="Staff" disabled={me || u.admin} onPress={() => patchUser(u, { staff: !u.staff })} />
                      <Toggle on={!!u.admin} label="Admin" disabled={me} onPress={() => ask(u.admin ? 'Remove admin access?' : 'Make this account an administrator?', u.username, 'Yes', () => patchUser(u, { admin: !u.admin }))} />
                      {!me && <Pressable onPress={() => delUser(u)} style={st.act} accessibilityLabel={`Delete ${u.username}`}><Ionicons name="trash-outline" size={16} color={C.red} /></Pressable>}
                    </View>
                  </View>
                );
              })}
            </>
          ) : <Empty>No accounts yet.</Empty>
        )}
      </Wrap>
    </Page>
  );
}

function Toggle({ on, label, onPress, disabled }: { on: boolean; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[st.toggle, on && st.toggleOn, disabled && { opacity: 0.5 }]}
      accessibilityRole="switch" accessibilityState={{ checked: on, disabled }} accessibilityLabel={label}>
      <Text style={[st.toggleTxt, on && { color: C.white }]}>{on ? `✓ ${label}` : label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  weak: { marginTop: 14, padding: 14, borderRadius: 6, borderWidth: 1, borderColor: C.amber, backgroundColor: '#fff7e6' },
  weakText: { fontSize: 14, fontFamily: F.r, color: C.ink, lineHeight: 21 },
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
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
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
  sync: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, marginTop: 16, padding: 14, borderWidth: 1, borderColor: C.line, borderRadius: 6 },
  userRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.line },
  lineT: { fontSize: 15, fontFamily: F.m, color: C.ink },
  search: { minHeight: 42, borderWidth: 1, borderColor: C.line, borderRadius: 4, paddingHorizontal: 12, fontSize: 16, fontFamily: F.r, color: C.ink },
  toggle: { borderWidth: 1, borderColor: C.line, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  toggleOn: { backgroundColor: C.ok, borderColor: C.ok },
  toggleTxt: { fontSize: 13, fontFamily: F.m, color: C.ink },
});
