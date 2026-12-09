import { Ionicons } from '@expo/vector-icons';
import { Href, useRouter } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Platform, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL, apiClearNotices, apiNotices, apiReadNotices, Notice } from './api';
import { useStore } from './store';
import { C, F } from './theme';

/** How often the app asks the server for new notifications while it is open. */
const EVERY_MS = 20_000;

interface Ctx {
  items: Notice[];
  unread: number;
  on: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  open: (n: Notice) => void;
  readAll: () => void;
  clear: () => void;
}
const NoticeCtx = createContext<Ctx | null>(null);
export const useNotices = () => {
  const c = useContext(NoticeCtx);
  if (!c) throw new Error('useNotices outside NoticeProvider');
  return c;
};

/** Browser alerts (web only): shown when the tab is in the background, once the person allows them. */
export const browserAlerts = {
  supported: () => Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window,
  state: (): string => (browserAlerts.supported() ? Notification.permission : 'unsupported'),
  ask: async () => (browserAlerts.supported() ? Notification.requestPermission() : 'unsupported'),
};

/** Keeps the signed-in person's notifications, checks for new ones, and pops up a banner when one arrives. */
export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { token, demo } = useStore();
  const on = !!API_URL && !!token && !demo;
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ n: Notice; more: number } | null>(null);
  const last = useRef(0);       // newest id seen
  const first = useRef(true);   // the first load fills the list without a banner
  const busy = useRef<Promise<void> | null>(null); // one check at a time
  const gen = useRef(0);        // bumps on sign-in/out, so a late answer for the old account is dropped

  const check = useCallback(async () => {
    if (!on || !token) return;
    const g = gen.current, isFirst = first.current, after = isFirst ? 0 : last.current;
    try {
      const r = await apiNotices(token, after);
      if (g !== gen.current) return;
      setUnread(r.unread);
      const ids = r.items.map(n => n.id);
      if (ids.length) last.current = Math.max(last.current, ...ids);
      first.current = false;
      if (isFirst) {
        setItems(r.items);
      } else if (r.items.length) {
        setItems(xs => [...r.items, ...xs.filter(x => !ids.includes(x.id))].slice(0, 100));
        const fresh = r.items.filter(n => !n.read && n.id > after);
        if (fresh.length) {
          setBanner({ n: fresh[0], more: fresh.length - 1 });
          if (Platform.OS !== 'web') Vibration.vibrate(250);
          if (browserAlerts.state() === 'granted' && document.visibilityState !== 'visible') {
            const sys = new Notification(fresh[0].title, { body: fresh[0].body, tag: `ir-${fresh[0].id}` });
            sys.onclick = () => { window.focus(); router.push((fresh[0].link || '/notifications') as Href); };
          }
        }
      }
    } catch { /* offline: try again next time */ }
  }, [on, token, router]);

  const refresh = useCallback(() => {
    if (busy.current) return busy.current;
    const p: Promise<void> = check().finally(() => { if (busy.current === p) busy.current = null; });
    busy.current = p;
    return p;
  }, [check]);

  // Start fresh for each account, then check every EVERY_MS and whenever the app comes back to the front.
  useEffect(() => {
    gen.current++; busy.current = null;
    setItems([]); setUnread(0); setBanner(null); last.current = 0; first.current = true;
    if (!on) return;
    setLoading(true);
    refresh().finally(() => setLoading(false));
    const t = setInterval(refresh, EVERY_MS);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(); });
    return () => { clearInterval(t); sub.remove(); };
  }, [on, token]); // eslint-disable-line react-hooks/exhaustive-deps

  const markRead = useCallback((ids?: number[]) => {
    if (!token) return;
    setItems(xs => xs.map(n => (!ids || ids.includes(n.id) ? { ...n, read: true } : n)));
    setUnread(u => (ids ? Math.max(0, u - ids.length) : 0));
    apiReadNotices(token, ids).catch(() => {});
  }, [token]);

  const open = useCallback((n: Notice) => {
    if (!n.read) markRead([n.id]);
    setBanner(null);
    router.push((n.link || '/notifications') as Href);
  }, [markRead, router]);

  const value = useMemo<Ctx>(() => ({
    items, unread, on, loading, refresh, open,
    readAll: () => markRead(),
    clear: () => { if (token) { setItems([]); setUnread(0); apiClearNotices(token).catch(() => {}); } },
  }), [items, unread, on, loading, refresh, open, markRead, token]);

  return (
    <NoticeCtx.Provider value={value}>
      {children}
      {banner ? <Banner n={banner.n} more={banner.more} onOpen={() => open(banner.n)} onClose={() => setBanner(null)} /> : null}
    </NoticeCtx.Provider>
  );
}

const ICON: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  visit: 'calendar', enquiry: 'chatbubble-ellipses', requirement: 'options', review: 'document-text', approved: 'checkmark-circle', rejected: 'close-circle',
};
export const noticeIcon = (kind: string) => ICON[kind] ?? 'notifications';

/** Slides in at the top for a few seconds when a notification arrives. Tap to open it. */
function Banner({ n, more, onOpen, onClose }: { n: Notice; more: number; onOpen: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const y = useRef(new Animated.Value(-140)).current;
  useEffect(() => {
    y.setValue(-140);
    Animated.spring(y, { toValue: 0, useNativeDriver: Platform.OS !== 'web' }).start();
    const t = setTimeout(onClose, 8000);
    return () => clearTimeout(t);
  }, [n.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={[st.wrap, { top: insets.top + 8, transform: [{ translateY: y }] }]} pointerEvents="box-none">
      <Pressable onPress={onOpen} style={st.banner} accessibilityRole="alert" accessibilityLabel={`${n.title}. ${n.body}`}>
        <View style={st.icon}><Ionicons name={noticeIcon(n.kind)} size={20} color={C.white} /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.title} numberOfLines={2}>{n.title}</Text>
          {n.body ? <Text style={st.body} numberOfLines={2}>{n.body}</Text> : null}
          {more > 0 ? <Text style={st.more}>and {more} more</Text> : null}
        </View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={20} color={C.mute} /></Pressable>
      </Pressable>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 1000 },
  banner: {
    width: '100%', maxWidth: 460, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 10, backgroundColor: C.bg,
    borderWidth: 1, borderColor: C.line, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
  icon: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontFamily: F.b, color: C.ink },
  body: { fontSize: 13, fontFamily: F.r, color: C.text, marginTop: 2 },
  more: { fontSize: 12, fontFamily: F.m, color: C.red, marginTop: 2 },
});
