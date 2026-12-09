import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COMPANY } from '../data';
import { callUs } from '../contact';
import { useNotices } from '../notices';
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
          <NoticeBell />
          <Pressable onPress={go(user ? '/account' : '/login')} hitSlop={8} accessibilityLabel={user ? 'My account' : 'Log in'}>
            <Ionicons name={user ? 'person-circle' : 'person-circle-outline'} size={28} color={user ? C.red : C.ink} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/** Bell with the number of new notifications, for signed-in people. In the top bar and in every page's title bar. */
export function NoticeBell({ style }: { style?: object }) {
  const router = useRouter();
  const { user } = useStore();
  const { unread } = useNotices();
  if (!user) return null;
  return (
    <Pressable onPress={() => router.push('/notifications')} hitSlop={8} style={style}
      accessibilityRole="button" accessibilityLabel={unread ? `Notifications, ${unread} new` : 'Notifications'}>
      <Ionicons name={unread ? 'notifications' : 'notifications-outline'} size={24} color={unread ? C.red : C.ink} />
      {unread ? <View style={st.badge}><Text style={st.badgeTxt}>{unread > 99 ? '99+' : unread}</Text></View> : null}
    </Pressable>
  );
}

const MenuLink =({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={st.menuLink} accessibilityRole="link"><Text style={st.menuTxt}>{label}</Text></Pressable>
);

const st = StyleSheet.create({
  bar: { backgroundColor: C.bg, borderBottomWidth: 1, borderColor: C.line, paddingBottom: 10 },
  barIn: { width: '100%', maxWidth: MAXW, alignSelf: 'center', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  logoMark: { width: 34, height: 34, borderRadius: 4 },
  logoTxt: { fontSize: 19, fontFamily: F.b, color: C.white, letterSpacing: -0.3 },
  menu: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: 12 },
  menuLink: { paddingHorizontal: 10, paddingVertical: 10 },
  menuTxt: { fontSize: 15, fontFamily: F.m, color: C.ink },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 14 },
  phone: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  phoneTxt: { fontSize: 14, fontFamily: F.m, color: C.ink },
  add: { borderWidth: 1, borderColor: C.red, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
  addTxt: { color: C.red, fontFamily: F.m, fontSize: 14 },
  badge: { position: 'absolute', top: -6, right: -8, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, backgroundColor: C.red, borderWidth: 2, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { color: C.white, fontSize: 10, fontFamily: F.b, lineHeight: 12 },
});
