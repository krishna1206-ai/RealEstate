import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { matchColor } from '../src/components/PropertyCard';
import { Btn, Empty, Grid, Note, Page, Title, Wrap } from '../src/components/ui';
import { budgetTxt, fits, needTxt, nice } from '../src/match';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

export default function AgentDesk() {
  const router = useRouter();
  const { state, props, byId, user } = useStore();
  const leads = useMemo(
    () => state.reqs.map(r => ({ r, f: fits(r, props) })).sort((a, b) => b.f.length - a.f.length),
    [state.reqs, props],
  );

  if (!user || (user.role !== 'Agent' && user.role !== 'Builder')) {
    return (
      <Page>
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>The agent desk is for agents and builders. Sign in with an account of that user type.</Empty>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { next: '/agent-desk' } })} />
            <Btn title="Register" kind="outline" onPress={() => router.push({ pathname: '/register', params: { next: '/agent-desk' } })} />
          </View>
        </Wrap>
      </Page>
    );
  }

  const hot = leads.filter(x => x.f.length && x.f[0].m.s >= 80).length;
  const visits = state.enq.filter(e => e.kind === 'Site visit').length;
  const stats: [number, string][] = [
    [props.length, 'Active listings'],
    [state.reqs.length, 'Customer requirements'],
    [hot, 'Strong-fit leads'],
    [state.enq.length - visits, 'Enquiries'],
    [visits, 'Site visits requested'],
  ];

  return (
    <Page>
      <Wrap style={{ paddingTop: 24, paddingBottom: 40 }}>
        <View style={st.stats}>
          {stats.map(([n, t]) => <View key={t} style={st.stat}><Text style={st.n}>{n}</Text><Text style={st.t}>{t}</Text></View>)}
        </View>
        <Btn title="Add Listing" icon="add" onPress={() => router.push('/property-submit-front')} style={{ alignSelf: 'flex-start', marginBottom: 24 }} />

        <Title sub="Sorted by how many homes fit. Call the strong ones first.">Customer requirements</Title>
        {leads.length ? (
          <Grid min={340} gap={12}>
            {leads.map(({ r, f }) => (
              <View key={r.id} style={st.row}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Text style={st.who}>{r.name}</Text>
                  <Text style={st.phone}>{r.phone}</Text>
                </View>
                <Text style={st.meta}>{needTxt(r)} · {budgetTxt(r)} · {nice(r.at)}</Text>
                {f.length ? (
                  <Pressable onPress={() => router.push(`/properties/${f[0].p.id}`)} style={st.best}>
                    <Text style={st.bestT} numberOfLines={1}>Best: {f[0].p.name}, {f[0].p.area}</Text>
                    <Text style={[st.pill, { color: matchColor(f[0].m.s) }]}>{f[0].m.s}% · {f.length} fit</Text>
                  </Pressable>
                ) : <Text style={[st.meta, { marginTop: 8 }]}>No fitting listing yet</Text>}
              </View>
            ))}
          </Grid>
        ) : <Empty>No requirements yet.</Empty>}

        <View style={{ height: 32 }} />
        <Title sub="Newest first.">Enquiries and site visits</Title>
        {state.enq.length ? (
          <Grid min={340} gap={12}>
            {state.enq.map((e, i) => {
              const p = e.pid != null ? byId(e.pid) : undefined;
              return (
                <View key={i} style={st.row}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text style={st.who}>{e.name}</Text>
                    <Text style={st.phone}>{e.phone}</Text>
                  </View>
                  <Text style={[st.kind, e.kind === 'Site visit' && { color: C.red }]}>
                    {e.kind}{e.kind === 'Site visit' ? `: ${e.day}, ${e.time}` : e.day && e.day !== 'Any day' ? ` · call ${e.day}` : ''}
                  </Text>
                  <Text style={st.meta}>{p ? `${p.name}, ${p.area}` : 'General enquiry'} · received {nice(e.at)}</Text>
                  {e.msg ? <Text style={[st.meta, { color: C.ink }]}>“{e.msg}”</Text> : null}
                </View>
              );
            })}
          </Grid>
        ) : <Empty>No enquiries yet.</Empty>}
        <Note>Customers shown at first launch are sample data. In production this desk reads from the server and is limited to staff accounts.</Note>
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  stat: { flexGrow: 1, flexBasis: 150, backgroundColor: C.soft, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14 },
  n: { fontSize: 28, fontFamily: F.b, color: C.ink },
  t: { fontSize: 13, fontFamily: F.r, color: C.text },
  row: { borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14 },
  who: { fontSize: 16, fontFamily: F.b, color: C.ink },
  phone: { fontSize: 14, fontFamily: F.m, color: C.red },
  kind: { fontSize: 13, fontFamily: F.m, color: C.ink, marginTop: 4 },
  meta: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 3 },
  best: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, backgroundColor: C.soft, borderRadius: 4, padding: 10 },
  bestT: { fontSize: 14, fontFamily: F.m, color: C.ink, flex: 1 },
  pill: { fontSize: 13, fontFamily: F.b },
});
