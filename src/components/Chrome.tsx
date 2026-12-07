import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CATS, COMPANY, LINKS, SOCIAL } from '../data';
import { callUs, emailUs, openUrl, whatsappUs } from '../contact';
import { useStore } from '../store';
import { C, F, MAXW } from '../theme';

const MARK = require('../../assets/logo-mark.png');
const WORDMARK = require('../../assets/logo-wordmark.png'); // 200 × 19, from indiaresidential.com

/** The company's "ir" mark with its indiaresidential.com wordmark (or white text on dark grounds). */
export function Logo({ light, compact }: { light?: boolean; compact?: boolean }) {
  const w = compact ? 150 : 200;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }} accessibilityLabel={COMPANY.name}>
      <Image source={MARK} style={st.logoMark} />
      {light
        ? <Text style={st.logoTxt}>{COMPANY.name}</Text>
        : <Image source={WORDMARK} style={{ width: w, height: (w * 19) / 200 }} resizeMode="contain" />}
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
  const narrow = width < 480;
  const go = (h: Href) => () => router.push(h);
  return (
    <View style={[st.bar, { paddingTop: insets.top + 8 }]}>
      <View style={st.barIn}>
        <Pressable onPress={go('/')} accessibilityRole="link"><Logo compact={narrow} /></Pressable>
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
          {narrow ? (
            <Pressable onPress={go('/property-submit-front')} hitSlop={8} accessibilityLabel="Add Listing">
              <Ionicons name="add-circle-outline" size={25} color={C.red} />
            </Pressable>
          ) : (
            <Pressable onPress={go('/property-submit-front')} style={st.add} accessibilityRole="button">
              <Text style={st.addTxt}>Add Listing</Text>
            </Pressable>
          )}
          {user?.staff && (
            <Pressable onPress={go('/admin')} style={st.add} accessibilityRole="button" accessibilityLabel="Admin panel">
              {narrow ? <Ionicons name="briefcase-outline" size={18} color={C.red} /> : <Text style={st.addTxt}>Admin</Text>}
            </Pressable>
          )}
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
          <Text style={st.fTag}>{COMPANY.tagline}.</Text>
          <View style={st.social}>
            {SOCIAL.map(x => (
              <Pressable key={x.url} onPress={() => openUrl(x.url)} style={st.socialBtn} accessibilityLabel={x.label} accessibilityRole="link">
                <Ionicons name={x.icon} size={18} color={C.white} />
              </Pressable>
            ))}
            <Pressable onPress={() => whatsappUs()} style={st.socialBtn} accessibilityLabel="WhatsApp" accessibilityRole="link">
              <Ionicons name="logo-whatsapp" size={18} color={C.white} />
            </Pressable>
          </View>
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
          <L t="indiaresidential.com" onPress={() => openUrl(COMPANY.website)} />
        </View>
      </View>
      <Text style={st.fCopy}>© {new Date().getFullYear()} {COMPANY.name}. All rights reserved.</Text>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { backgroundColor: C.bg, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 10 },
  barIn: { width: '100%', maxWidth: MAXW, alignSelf: 'center', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  logoMark: { width: 34, height: 34, borderRadius: 4 },
  logoTxt: { fontSize: 19, fontFamily: F.b, color: C.white, letterSpacing: -0.3 },
  social: { flexDirection: 'row', gap: 8, marginTop: 14 },
  socialBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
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
