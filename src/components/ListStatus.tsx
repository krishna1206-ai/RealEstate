import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useStore } from '../store';
import { C, F } from '../theme';
import { Btn } from './ui';

/** Shown above lists while listings download from the website, or when that failed. */
export default function ListStatus() {
  const { loading, loadError, props, refresh } = useStore();
  if (loadError) {
    return (
      <View style={[st.box, { borderColor: C.red }]}>
        <Text style={[st.t, { flex: 1 }]}>{props.length ? 'Showing saved listings. ' : ''}{loadError}</Text>
        <Btn small kind="outline" title="Try again" onPress={refresh} />
      </View>
    );
  }
  if (!loading) return null;
  return (
    <View style={st.box}>
      <ActivityIndicator color={C.red} />
      <Text style={st.t}>{props.length ? `Loading listings… ${props.length} so far` : 'Loading listings from indiaresidential.com…'}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderWidth: 1, borderColor: C.line, borderRadius: 6, backgroundColor: C.soft, marginBottom: 16 },
  t: { fontSize: 14, fontFamily: F.r, color: C.text },
});
