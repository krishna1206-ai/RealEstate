import { useRouter } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Footer } from '../../src/components/Chrome';
import { Grid, Page, Title, Wrap } from '../../src/components/ui';
import { POSTS } from '../../src/blog';
import { photoUri } from '../../src/data';
import { nice } from '../../src/match';
import { C, F } from '../../src/theme';

export default function Blog() {
  const router = useRouter();
  return (
    <Page>
      <Wrap style={{ paddingTop: 24 }}>
        <Title sub="Plain-language guides for home and plot buyers.">Blog</Title>
        <Grid min={300}>
          {POSTS.map(p => (
            <Pressable key={p.slug} onPress={() => router.push(`/blog/${p.slug}`)} style={st.card} accessibilityRole="link">
              <Image source={{ uri: photoUri(p.photo, 700) }} style={st.img} />
              <View style={{ padding: 14 }}>
                <Text style={st.meta}>{nice(p.date)} · {p.mins} min read</Text>
                <Text style={st.t}>{p.title}</Text>
                <Text style={st.d} numberOfLines={3}>{p.intro}</Text>
                <Text style={st.more}>Read more ›</Text>
              </View>
            </Pressable>
          ))}
        </Grid>
      </Wrap>
      <Footer />
    </Page>
  );
}

const st = StyleSheet.create({
  card: { borderWidth: 1, borderColor: C.line, borderRadius: 6, overflow: 'hidden', backgroundColor: C.bg },
  img: { width: '100%', height: 180 },
  meta: { fontSize: 13, fontFamily: F.r, color: C.mute },
  t: { fontSize: 18, fontFamily: F.b, color: C.ink, marginTop: 4 },
  d: { fontSize: 15, fontFamily: F.r, color: C.text, marginTop: 6, lineHeight: 22 },
  more: { fontSize: 14, fontFamily: F.m, color: C.red, marginTop: 10 },
});
