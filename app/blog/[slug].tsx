import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Image, StyleSheet, Text } from 'react-native';
import { Footer } from '../../src/components/Chrome';
import { Btn, Empty, Page, Wrap } from '../../src/components/ui';
import { postBySlug } from '../../src/blog';
import { photoUri } from '../../src/data';
import { nice } from '../../src/match';
import { C, F } from '../../src/theme';

export default function BlogPost() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const post = postBySlug(slug);
  if (!post) {
    return <Page><Wrap style={{ paddingTop: 24 }}><Empty>This article could not be found.</Empty></Wrap></Page>;
  }
  return (
    <Page>
      <Stack.Screen options={{ title: 'Blog' }} />
      <Image source={{ uri: photoUri(post.photo, 1400) }} style={st.hero} />
      <Wrap style={{ paddingTop: 22, maxWidth: 760 }}>
        <Text style={st.meta}>{nice(post.date)} · {post.mins} min read</Text>
        <Text style={st.h1}>{post.title}</Text>
        <Text style={st.intro}>{post.intro}</Text>
        {post.body.map((b, i) =>
          b.startsWith('## ')
            ? <Text key={i} style={st.h2}>{b.slice(3)}</Text>
            : <Text key={i} style={st.p}>{b}</Text>,
        )}
        <Btn title="Post your requirement" onPress={() => router.push('/post-requirement')} style={{ alignSelf: 'flex-start', marginTop: 28 }} />
      </Wrap>
      <Footer />
    </Page>
  );
}

const st = StyleSheet.create({
  hero: { width: '100%', height: 260 },
  meta: { fontSize: 13, fontFamily: F.r, color: C.mute },
  h1: { fontSize: 30, lineHeight: 36, fontFamily: F.b, color: C.ink, marginTop: 6, letterSpacing: -0.4 },
  intro: { fontSize: 18, lineHeight: 28, fontFamily: F.r, color: C.ink, marginTop: 12 },
  h2: { fontSize: 20, fontFamily: F.b, color: C.ink, marginTop: 24 },
  p: { fontSize: 16, lineHeight: 26, fontFamily: F.r, color: C.text, marginTop: 8 },
});
