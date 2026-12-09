import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MyProperties from '../../src/components/MyProperties';
import { Btn, IconName, Page, Wrap } from '../../src/components/ui';
import { callUs, emailUs, openUrl, whatsappUs } from '../../src/contact';
import { COMPANY, LINKS } from '../../src/data';
import { useNotices } from '../../src/notices';
import { useStore } from '../../src/store';
import { C, F } from '../../src/theme';

function Item({ icon, title, sub, onPress }: { icon: IconName; title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.item, pressed && { backgroundColor: C.soft }]} accessibilityRole="button">
      <Ionicons name={icon} size={20} color={C.red} />
      <View style={{ flex: 1 }}>
        <Text style={st.t}>{title}</Text>
        {sub ? <Text style={st.sub}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.mute} />
    </Pressable>
  );
}

export default function Account() {
  const router = useRouter();
  const { user, logout, state } = useStore();
  const { unread } = useNotices();
  const go = (h: Href) => () => router.push(h);
  const isStaff = !!user?.staff;

  return (
    <Page>
      <Wrap style={{ paddingTop: 24, maxWidth: 720 }}>
        {user ? (
          <View style={st.profile}>
            <Ionicons name="person-circle" size={56} color={C.red} />
            <View style={{ flex: 1 }}>
              <Text style={st.name}>{user.name || user.username}</Text>
              <Text style={st.sub}>{[user.staff ? 'Staff' : user.role, user.email, user.mobile].filter(Boolean).join(' · ')}</Text>
            </View>
            <Btn small kind="outline" title="Log out" onPress={logout} />
          </View>
        ) : (
          <View style={st.profile}>
            <View style={{ flex: 1, minWidth: 220 }}>
              <Text style={st.name}>Sign in to your account</Text>
              <Text style={st.sub}>Save requirements, add listings and track your enquiries.</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn small title="Log in" onPress={go('/login')} />
              <Btn small kind="outline" title="Register" onPress={go('/register')} />
            </View>
          </View>
        )}

        {user ? (
          <>
            <View style={[st.box, { marginTop: 16 }]}>
              <Item icon={unread ? 'notifications' : 'notifications-outline'} title={unread ? `Notifications (${unread} new)` : 'Notifications'}
                sub="Enquiries and site visits for your listings, and when they go live" onPress={go('/notifications')} />
            </View>
            <Text style={st.group}>My properties</Text>
            <MyProperties />
          </>
        ) : null}

        <Text style={st.group}>Properties</Text>
        <View style={st.box}>
          <Item icon="add-circle-outline" title="Add Listing" sub={user ? 'Our team reviews it before it goes live' : 'List your property: sign in when you submit'} onPress={go('/property-submit-front')} />
          {user && <Item icon="person-outline" title="My profile" sub={state.session?.weak ? 'Change your password: it is easy to guess' : 'Edit your details, change password'} onPress={go('/profile')} />}
          {user && <Item icon="home-outline" title="My listings" sub="See their status, edit or delete them" onPress={go('/my-listings')} />}
          <Item icon="options-outline" title="Post requirement" onPress={go('/post-requirement')} />
          <Item icon="git-compare-outline" title="Compare listings" sub={`${state.compare.length} selected`} onPress={go('/compare')} />
          {isStaff && <Item icon="briefcase-outline" title="Admin panel" sub="Leads, listing review and users" onPress={go('/admin')} />}
        </View>

        <Text style={st.group}>Company</Text>
        <View style={st.box}>
          <Item icon="information-circle-outline" title="About us" onPress={go('/about-us')} />
          <Item icon="newspaper-outline" title="Blog" sub="Guides for home buyers" onPress={go('/blog')} />
          <Item icon="mail-outline" title="Contact us" onPress={go('/contact-us')} />
          <Item icon="shield-checkmark-outline" title="Privacy policy" onPress={go('/privacy-policy')} />
          <Item icon="document-text-outline" title="Terms of use" onPress={go('/terms')} />
          {LINKS.map(l => <Item key={l.url} icon="open-outline" title={l.label} sub={l.url.replace('https://', '')} onPress={() => openUrl(l.url)} />)}
        </View>

        <Text style={st.group}>Talk to an advisor</Text>
        <View style={st.box}>
          <Item icon="call-outline" title="Call" sub={COMPANY.phone} onPress={callUs} />
          <Item icon="logo-whatsapp" title="WhatsApp" sub={COMPANY.phone} onPress={() => whatsappUs()} />
          <Item icon="at-outline" title="Email" sub={COMPANY.email} onPress={() => emailUs()} />
        </View>
        {user && !isStaff && <Text style={st.hint}>India Residential staff: ask an administrator to give your account staff access to open the admin panel.</Text>}
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  profile: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, backgroundColor: C.soft, borderRadius: 6, padding: 16, borderWidth: 1, borderColor: C.line },
  name: { fontSize: 19, fontFamily: F.b, color: C.ink },
  group: { fontSize: 13, fontFamily: F.m, color: C.mute, marginTop: 24, marginBottom: 8 },
  box: { borderWidth: 1, borderColor: C.line, borderRadius: 6, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg },
  t: { fontSize: 16, fontFamily: F.m, color: C.ink },
  sub: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 1 },
  hint: { fontSize: 13, fontFamily: F.r, color: C.mute, marginTop: 14 },
});
