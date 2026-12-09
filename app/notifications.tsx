import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Btn, Empty, Page, Wrap } from '../src/components/ui';
import { browserAlerts, noticeIcon, useNotices } from '../src/notices';
import { ask } from '../src/notify';
import { useStore } from '../src/store';
import { C, F } from '../src/theme';

/** "5 min ago", "Yesterday, 4:30 pm", "8 Dec, 11:02 am". */
function when(iso: string) {
  const d = new Date(iso), now = Date.now(), mins = Math.round((now - d.getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const day = new Date(now); day.setHours(0, 0, 0, 0);
  if (d.getTime() >= day.getTime()) return `Today, ${time}`;
  if (d.getTime() >= day.getTime() - 864e5) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time}`;
}

export default function Notifications() {
  const router = useRouter();
  const { user, demo } = useStore();
  const { items, unread, on, loading, refresh, open, readAll, clear } = useNotices();
  const [alerts, setAlerts] = useState(browserAlerts.state());
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  if (!user) {
    return (
      <Page>
        <Wrap style={{ paddingTop: 24, maxWidth: 560 }}>
          <Empty>Sign in to see your notifications: enquiries and site visits for your listings, and when your listings go live.</Empty>
          <Btn title="Log in" onPress={() => router.push({ pathname: '/login', params: { back: '1' } })} style={{ alignSelf: 'flex-start', marginTop: 16 }} />
        </Wrap>
      </Page>
    );
  }

  return (
    <Page>
      <Stack.Screen options={{ title: 'Notifications' }} />
      <Wrap style={{ paddingTop: 20, paddingBottom: 40, maxWidth: 720 }}>
        <View style={st.head}>
          <View style={{ flex: 1, minWidth: 200 }}>
            <Text style={st.h1}>Notifications</Text>
            <Text style={st.sub}>{unread ? `${unread} new` : 'You are all caught up.'}</Text>
          </View>
          {unread ? <Btn small kind="outline" title="Mark all read" icon="checkmark-done" onPress={readAll} /> : null}
          {items.length ? <Btn small kind="outline" title="Clear" icon="trash-outline"
            onPress={() => ask('Clear all notifications?', 'They will be removed from this list.', 'Clear', clear)} /> : null}
        </View>

        {alerts === 'default' ? (
          <View style={st.tip}>
            <Ionicons name="notifications-outline" size={20} color={C.red} />
            <Text style={[st.sub, { flex: 1, marginTop: 0 }]}>Get an alert from your browser even when this tab is in the background.</Text>
            <Btn small title="Turn on" onPress={async () => setAlerts(await browserAlerts.ask())} />
          </View>
        ) : null}

        {demo || !on ? <Empty>Notifications need the India Residential server. They are not available in demo mode.</Empty> : null}
        {on && loading && !items.length ? <ActivityIndicator color={C.red} style={{ marginTop: 24 }} /> : null}
        {on && !loading && !items.length ? (
          <Empty>No notifications yet. When a buyer sends an enquiry or books a site visit for your listing, or your listing goes live, it shows here.</Empty>
        ) : null}

        <View style={st.list}>
          {items.map(n => (
            <Pressable key={n.id} onPress={() => open(n)} style={({ pressed }) => [st.item, !n.read && st.unread, pressed && { opacity: 0.8 }]}
              accessibilityRole="button" accessibilityLabel={`${n.read ? '' : 'New. '}${n.title}. ${n.body}`}>
              <View style={[st.icon, n.read && { backgroundColor: C.soft }]}>
                <Ionicons name={noticeIcon(n.kind)} size={18} color={n.read ? C.mute : C.white} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[st.title, n.read && { fontFamily: F.m }]}>{n.title}</Text>
                {n.body ? <Text style={st.body}>{n.body}</Text> : null}
                <Text style={st.time}>{when(n.at)}</Text>
              </View>
              {!n.read ? <View style={st.dot} /> : <Ionicons name="chevron-forward" size={16} color={C.mute} />}
            </Pressable>
          ))}
        </View>
      </Wrap>
    </Page>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 14 },
  h1: { fontSize: 26, fontFamily: F.b, color: C.ink },
  sub: { fontSize: 14, fontFamily: F.r, color: C.text, marginTop: 2 },
  tip: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, borderRadius: 6, borderWidth: 1, borderColor: C.line, backgroundColor: C.soft, marginBottom: 14 },
  list: { borderWidth: 1, borderColor: C.line, borderRadius: 6, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg },
  unread: { backgroundColor: '#fff5f6' },
  icon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontFamily: F.b, color: C.ink },
  body: { fontSize: 14, fontFamily: F.r, color: C.text, marginTop: 2 },
  time: { fontSize: 12, fontFamily: F.r, color: C.mute, marginTop: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.red, marginTop: 6 },
});
