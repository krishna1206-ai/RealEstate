import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATS, COMPANY, LINKS } from '../data';
import { callUs, emailUs, openUrl } from '../contact';
import { useStore } from '../store';
import { C, F, MAXW } from '../theme';

export function Logo({ light }: { light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={st.logoMark}><Ionicons name="home" size={17} color={C.white} /></View>
      <Text style={[st.logoTxt, light && { color: C.white }]}>{COMPANY.name}</Text>
    </View>
  );
}

/** Site-style top bar: logo, menu (wide screens), phone, Add Listing, account. */
export function TopBar() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useStore();
  const wide = width >= 900;
  const go = (h: Href) => () => router.push(h);
  return (
    <View style={[st.bar, { paddingTop: insets.top + 8 }]}>
      <View style={st.barIn}>
        <Pressable onPress={go('/')} accessibilityRole="link"><Logo /></Pressable>
        {wide && (
          <View style={st.menu}>
            <MenuLink label="Residential" onPress={go('/listings/residential')} />
            <MenuLink label="Apartments" onPress={go('/listings/apartments')} />
            <MenuLink label="Villas" onPress={go('/listings/villas')} />
            <MenuLink label="Plots" onPress={go('/listings/plots-for-sale')} />
            <MenuLink label="Post Requirement" onPress={go('/post-requirement')} />
            <MenuLink label="About" onPress={go('/about-us')} />
            <MenuLink label="Blog" onPress={go('/blog')} />
            <MenuLink label="Contact Us" onPress={go('/contact-us')} />
          </View>
        )}
        <View style={st.right}>
          {wide && (
            <Pressable onPress={callUs} style={st.phone}>
              <Ionicons name="call" size={16} color={C.red} />
              <Text style={st.phoneTxt}>{COMPANY.phone}</Text>
            </Pressable>
          )}
          {!wide && <Pressable onPress={callUs} hitSlop={8} accessibilityLabel="Call us"><Ionicons name="call-outline" size={22} color={C.ink} /></Pressable>}
          {wide && (
            <Pressable onPress={go('/favourites')} hitSlop={8} accessibilityLabel="Favourites">
              <Ionicons name="heart-outline" size={23} color={C.ink} />
            </Pressable>
          )}
          <Pressable onPress={go('/property-submit-front')} style={st.add} accessibilityRole="button">
            <Text style={st.addTxt}>Add Listing</Text>
          </Pressable>
          <Pressable onPress={go(user ? '/account' : '/login')} hitSlop={8} accessibilityLabel={user ? 'My account' : 'Log in'}>
            <Ionicons name={user ? 'person-circle' : 'person-circle-outline'} size={28} color={user ? C.red : C.ink} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const MenuLink = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={st.menuLink} accessibilityRole="link"><Text style={st.menuTxt}>{label}</Text></Pressable>
);

/** Dark footer with the reference site's three columns. */
export function Footer() {
  const router = useRouter();
  const L = ({ t, h, onPress }: { t: string; h?: Href; onPress?: () => void }) => (
    <Pressable onPress={onPress ?? (() => h && router.push(h))} accessibilityRole="link"><Text style={st.fLink}>{t}</Text></Pressable>
  );
  return (
    <View style={st.footer}>
      <View style={st.fIn}>
        <View style={st.fCol}>
          <Logo light />
          <Text style={st.fTag}>{COMPANY.tagline}, matched to your requirement.</Text>
        </View>
        <View style={st.fCol}>
          <Text style={st.fHead}>Company</Text>
          <L t="About us" h="/about-us" />
          <L t="Contact us" h="/contact-us" />
          <L t="Blog" h="/blog" />
          {LINKS.map(l => <L key={l.url} t={l.label} onPress={() => openUrl(l.url)} />)}
        </View>
        <View style={st.fCol}>
          <Text style={st.fHead}>Properties</Text>
          {CATS.slice(1).map(c => <L key={c.slug} t={c.label} h={`/listings/${c.slug}`} />)}
          <L t="Post your requirement" h="/post-requirement" />
        </View>
        <View style={st.fCol}>
          <Text style={st.fHead}>Contact</Text>
          {COMPANY.offices.map(o => <Text key={o.city} style={st.fTxt}>{o.address}</Text>)}
          <L t={COMPANY.phone} onPress={callUs} />
          <L t={COMPANY.email} onPress={() => emailUs()} />
        </View>
      </View>
      <Text style={st.fCopy}>© {new Date().getFullYear()} {COMPANY.name}. Sample company details shown.</Text>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: C.bg, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 10 },
  barIn: { width: '100%', maxWidth: MAXW, alignSelf: 'center', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  logoMark: { width: 32, height: 32, borderRadius: 4, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  logoTxt: { fontSize: 19, fontFamily: F.b, color: C.ink, letterSpacing: -0.3 },
  menu: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: 12 },
  menuLink: { paddingHorizontal: 10, paddingVertical: 10 },
  menuTxt: { fontSize: 15, fontFamily: F.m, color: C.ink },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 14 },
  phone: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  phoneTxt: { fontSize: 14, fontFamily: F.m, color: C.ink },
  add: { borderWidth: 1, borderColor: C.red, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
  addTxt: { color: C.red, fontFamily: F.m, fontSize: 14 },
  footer: { backgroundColor: C.dark, paddingTop: 36, paddingBottom: 24, marginTop: 40 },
  fIn: { width: '100%', maxWidth: MAXW, alignSelf: 'center', paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 28 },
  fCol: { flexGrow: 1, flexBasis: 200, gap: 8 },
  fHead: { color: C.white, fontFamily: F.b, fontSize: 16, marginBottom: 4 },
  fTag: { color: '#b9c2cc', fontFamily: F.r, fontSize: 14, marginTop: 10, lineHeight: 21 },
  fLink: { color: '#d6dbe0', fontFamily: F.r, fontSize: 14, paddingVertical: 3 },
  fTxt: { color: '#b9c2cc', fontFamily: F.r, fontSize: 14, lineHeight: 20 },
  fCopy: { color: '#8a939c', fontFamily: F.r, fontSize: 13, textAlign: 'center', marginTop: 28, paddingHorizontal: 16 },
});
