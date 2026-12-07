import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { matchColor } from '../src/components/PropertyCard';
import { Btn, Empty, Grid, Note, Page, Title, Wrap } from '../src/components/ui';
import { apiLeads, ApiError, LeadRow } from '../src/api';
import { amenCode, Cat, Enquiry, ListingType, Requirement } from '../src/data';
import { budgetTxt, fits, needTxt, nice, placeTxt } from '../src/match';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const list = (v: unknown) => (Array.isArray(v) ? v.map(str) : []);

const toReq = (d: LeadRow): Requirement => ({
  id: String(d.id), name: str(d.name), phone: str(d.phone), city: str(d.city), areas: list(d.areas), min: +str(d.min) || 0, max: +str(d.max) || 0,
  bhk: str(d.bhk), type: (str(d.type) || 'Any') as 'Any' | Cat, listing: (str(d.listing) || 'Any') as 'Any' | ListingType, sqft: +str(d.sqft) || 0,
  poss: str(d.poss) || 'Any', amen: list(d.amen).map(a => amenCode(a)).filter((a): a is string => !!a), at: d.at, mine: false, status: d.status,
});
const toEnq = (d: LeadRow): Enquiry => ({
  kind: (str(d.kind) || 'Enquiry') as Enquiry['kind'], name: str(d.name), phone: str(d.phone), email: str(d.email), pid: +str(d.pid) || null,
  day: str(d.day), time: str(d.time), msg: str(d.msg), at: d.at, status: d.status,
});

export default function AgentDesk() {
  const router = useRouter();
  const { props, byId, user, token } = useStore();
  const [reqs, setReqs] = useState<Requirement[]>([]);
  const [enq, setEnq] = useState<Enquiry[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!token || !user?.staff) return;
    setBusy(true); setErr('');
    try {
      const d = await apiLeads(token);
      setReqs(d.requirements.map(toReq));
      setEnq(d.enquiries.map(toEnq));
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Could not load leads.');
    } finally {
      setBusy(false);
    }
  }, [token, user?.staff]);
  useEffect(() => { load(); }, [load]);

  const leads = useMemo(() => reqs.map(r => ({ r, f: fits(r, props) })), [reqs, props]);

  if (!user || !user.staff) {
    return (
      <Page>
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>
            {user
              ? 'The agent desk is for India Residential staff. Ask the site admin to tick "App staff" on your user profile in WordPress, then sign in again.'
              : 'The agent desk is for India Residential staff. Sign in with your staff account.'}
          </Empty>
          {!user && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { next: '/agent-desk' } })} />
            </View>
          )}
        </Wrap>
      </Page>
    );
  }

  const isNew = (s?: string) => !s || s === 'New';
  const visits = enq.filter(e => e.kind === 'Site visit').length;
  const stats: [number, string][] = [
    [props.length, 'Listings'],
    [reqs.length, 'Customer requirements'],
    [reqs.filter(r => isNew(r.status)).length + enq.filter(e => isNew(e.status)).length, 'New leads to call'],
    [enq.length - visits, 'Enquiries'],
    [visits, 'Site visits requested'],
  ];
  const call = (phone: string) => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => {});

  return (
    <Page>
      <Wrap style={{ paddingTop: 24, paddingBottom: 40 }}>
        <View style={st.stats}>
          {stats.map(([n, t]) => <View key={t} style={st.stat}><Text style={st.n}>{n}</Text><Text style={st.t}>{t}</Text></View>)}
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
          <Btn title="Add Listing" icon="add" onPress={() => router.push('/property-submit-front')} />
          <Btn title={busy ? 'Refreshing…' : 'Refresh'} icon="refresh" kind="outline" onPress={load} disabled={busy} />
        </View>
        {err ? <Text style={st.err}>{err}</Text> : null}
        {busy && !reqs.length && !enq.length ? <ActivityIndicator color={C.red} style={{ marginBottom: 20 }} /> : null}

        <Title sub="Newest first, with the listings that fit each one. Update a lead's status in WP admin.">Customer requirements</Title>
        {leads.length ? (
          <Grid min={340} gap={12}>
            {leads.map(({ r, f }) => (
              <View key={r.id} style={st.row}>
                <View style={st.top}>
                  <Text style={st.who}>{r.name}</Text>
                  <Pressable onPress={() => call(r.phone)}><Text style={st.phone}>{r.phone}</Text></Pressable>
                </View>
                <Text style={st.meta}>{needTxt(r)} · {budgetTxt(r)} · {nice(r.at)}</Text>
                <Text style={[st.status, isNew(r.status) && { color: C.red }]}>{r.status || 'New'}</Text>
                {f.length ? (
                  <Pressable onPress={() => router.push(`/properties/${f[0].p.id}`)} style={st.best}>
                    <Text style={st.bestT} numberOfLines={1}>Best: {f[0].p.name}</Text>
                    <Text style={[st.pill, { color: matchColor(f[0].m.s) }]}>{f[0].m.s}% · {f.length} fit</Text>
                  </Pressable>
                ) : <Text style={[st.meta, { marginTop: 8 }]}>No fitting listing yet</Text>}
              </View>
            ))}
          </Grid>
        ) : !busy ? <Empty>No requirements yet.</Empty> : null}

        <View style={{ height: 32 }} />
        <Title sub="Newest first.">Enquiries and site visits</Title>
        {enq.length ? (
          <Grid min={340} gap={12}>
            {enq.map((e, i) => {
              const p = e.pid != null ? byId(e.pid) : undefined;
              return (
                <View key={i} style={st.row}>
                  <View style={st.top}>
                    <Text style={st.who}>{e.name}</Text>
                    <Pressable onPress={() => call(e.phone)}><Text style={st.phone}>{e.phone}</Text></Pressable>
                  </View>
                  <Text style={[st.kind, e.kind === 'Site visit' && { color: C.red }]}>
                    {e.kind}{e.kind === 'Site visit' ? `: ${e.day}, ${e.time}` : e.day && e.day !== 'Any day' ? ` · call ${e.day}` : ''} · {e.status || 'New'}
                  </Text>
                  {p ? (
                    <Pressable onPress={() => router.push(`/properties/${p.id}`)}><Text style={[st.meta, { color: C.red }]}>{p.name}, {placeTxt(p)}</Text></Pressable>
                  ) : <Text style={st.meta}>{e.pid ? `Listing IR${e.pid}` : 'General enquiry'}</Text>}
                  <Text style={st.meta}>Received {nice(e.at)}{e.email ? ` · ${e.email}` : ''}</Text>
                  {e.msg ? <Text style={[st.meta, { color: C.ink }]}>“{e.msg}”</Text> : null}
                </View>
              );
            })}
          </Grid>
        ) : !busy ? <Empty>No enquiries yet.</Empty> : null}
        <Note>Leads come from the app and are stored on indiaresidential.com, where you can also see them under App requirements and App enquiries in WP admin.</Note>
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  stat: { flexGrow: 1, flexBasis: 150, backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14 },
  n: { fontSize: 28, fontFamily: F.b, color: C.ink },
  t: { fontSize: 13, fontFamily: F.r, color: C.text },
  err: { color: C.red, fontFamily: F.m, fontSize: 14, marginBottom: 14 },
  row: { borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  who: { fontSize: 16, fontFamily: F.b, color: C.ink, flexShrink: 1 },
  phone: { fontSize: 14, fontFamily: F.m, color: C.red },
  kind: { fontSize: 13, fontFamily: F.m, color: C.ink, marginTop: 4 },
  status: { fontSize: 12, fontFamily: F.b, color: C.ok, marginTop: 4 },
  meta: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 3 },
  best: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, backgroundColor: C.soft, borderRadius: 4, padding: 10 },
  bestT: { fontSize: 14, fontFamily: F.m, color: C.ink, flex: 1 },
  pill: { fontSize: 13, fontFamily: F.b },
});
