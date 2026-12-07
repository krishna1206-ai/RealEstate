import { Ionicons } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { Image, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { photoUri } from '../data';
import { C, F } from '../theme';

/** Swipeable photo gallery with arrows (for mouse users) and a counter. */
export default function Gallery({ photos, height = 340 }: { photos: (number | string)[]; height?: number }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [w, setW] = useState(0);
  const [i, setI] = useState(0);
  const go = (n: number) => {
    const k = Math.max(0, Math.min(photos.length - 1, n));
    ref.current?.scrollTo({ x: k * w, animated: true });
    setI(k);
  };
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => w && setI(Math.round(e.nativeEvent.contentOffset.x / w));

  return (
    <View style={{ height, backgroundColor: C.soft }} onLayout={e => setW(e.nativeEvent.layout.width)}>
      {w > 0 && (
        <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onEnd} onScrollEndDrag={onEnd} scrollEventThrottle={16}>
          {photos.map((ph, k) => <Image key={k} source={{ uri: photoUri(ph, 1400) }} style={{ width: w, height }} resizeMode="cover" accessibilityLabel={`Photo ${k + 1}`} />)}
        </ScrollView>
      )}
      {photos.length > 1 && (
        <>
          {i > 0 && <Pressable style={[st.arrow, { left: 10 }]} onPress={() => go(i - 1)} accessibilityLabel="Previous photo"><Ionicons name="chevron-back" size={22} color={C.ink} /></Pressable>}
          {i < photos.length - 1 && <Pressable style={[st.arrow, { right: 10 }]} onPress={() => go(i + 1)} accessibilityLabel="Next photo"><Ionicons name="chevron-forward" size={22} color={C.ink} /></Pressable>}
          <Text style={st.count}>{i + 1} / {photos.length}</Text>
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  arrow: { position: 'absolute', top: '50%', marginTop: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', right: 12, bottom: 12, backgroundColor: 'rgba(0,0,0,0.6)', color: C.white, fontFamily: F.m, fontSize: 13, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 3, overflow: 'hidden' },
});
