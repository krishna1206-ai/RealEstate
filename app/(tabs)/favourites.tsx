import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Footer } from '../../src/components/Chrome';
import PropertyCard from '../../src/components/PropertyCard';
import { Btn, Empty, Grid, Page, Title, Wrap } from '../../src/components/ui';
import { Property } from '../../src/data';
import { budgetTxt, fits, needTxt, nice } from '../../src/match';
import { ask } from '../../src/notify';
import { useStore } from '../../src/store';
import { C, F } from '../../src/theme';

export default function Favourites() {
  const router = useRouter();
  const { state, byId, props, setDraft, delReq } = useStore();
  const list = state.favs.map(byId).filter((p): p is Property => !!p);
  const mine = state.reqs.filter(r => r.mine);

  return (
    <Page>
      <Wrap style={{ paddingTop: 24 }}>
        <Title sub="Homes you saved to compare or visit.">Favourites</Title>
        {state.compare.length ? (
          <Btn title={`Compare selected (${state.compare.length})`} icon="git-compare-outline" kind="dark" onPress={() => router.push('/compare')} style={{ alignSelf: 'flex-start', marginBottom: 16 }} />
        ) : null}
        {list.length ? <Grid>{list.map(p => <PropertyCard key={p.id} p={p} />)}</Grid> : <Empty>Nothing saved yet. Tap the heart on any listing to keep it here.</Empty>}

        <View style={{ height: 36 }} />
        <Title sub="Open one to see its matches again.">My saved requirements</Title>
        {mine.length ? mine.map(r => (
          <View key={r.id} style={st.req}>
            <View style={{ flex: 1, minWidth: 220 }}>
              <Text style={st.need}>{needTxt(r)}</Text>
              <Text style={st.meta}>{budgetTxt(r)} · saved {nice(r.at)} · {fits(r, props).length} homes fit</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn small title="See matches" onPress={() => { setDraft(r); router.push('/post-requirement'); }} />
              <Btn small kind="outline" title="Remove" onPress={() => ask('Remove requirement?', needTxt(r), 'Remove', () => delReq(r.id))} />
            </View>
          </View>
        )) : <Empty>No saved requirements yet. Fill in Post requirement and save it.</Empty>}
      </Wrap>
      <Footer />
    </Page>
  );
}

const st = StyleSheet.create({
  req: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: C.line, borderRadius: 6, padding: 14, marginBottom: 10 },
  need: { fontSize: 16, fontFamily: F.b, color: C.ink },
  meta: { fontSize: 14, fontFamily: F.r, color: C.text, marginTop: 3 },
});
