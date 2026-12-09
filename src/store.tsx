import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, apiLogin, apiLogout, apiMe, apiRegister, fetchDetail, fetchListings, Mode, sendLead } from './api';
import { AM, EMPTY, Enquiry, LocalListing, Outbox, Property, Requirement, Role, START_REQ, Session, State, User } from './data';
import { today } from './match';

const KEY = 'ir.state.v3';
const DRAFT_KEY = 'ir.draft.v3';
const LIST_KEY = 'ir.listings.v2';
const LIST_TTL = 30 * 60 * 1000; // refresh listings every 30 minutes

export type Sent = 'sent' | 'queued';
export interface CityInfo { name: string; n: number }

interface Store {
  ready: boolean;
  state: State;
  /** Every published listing on indiaresidential.com, newest first. */
  props: Property[];
  loading: boolean;
  loadError: string;
  /** Where listings came from: our API (full details) or the website's public data (no prices) while our API is unavailable. */
  mode: Mode | null;
  refresh: () => void;
  byId: (id: number) => Property | undefined;
  loadDetail: (id: number) => Promise<Property | null>;
  cities: CityInfo[];
  areasIn: (city: string) => string[];
  draft: Requirement;
  setDraft: (r: Requirement) => void;
  patchDraft: (p: Partial<Requirement>) => void;
  saveReq: (r: Requirement, matches: number[]) => Promise<Sent>;
  delReq: (id: string) => void;
  addEnq: (e: Omit<Enquiry, 'at'>) => Promise<Sent>;
  toggleFav: (id: number) => boolean;
  toggleCompare: (id: number) => 'added' | 'removed' | 'full';
  clearCompare: () => void;
  user: User | null;
  token: string | null;
  register: (u: { username: string; email: string; mobile: string; role: Role; password: string }) => Promise<string | null>;
  login: (id: string, password: string) => Promise<{ error?: string; user?: User }>;
  logout: () => void;
  /** Signs in with a session the server already gave (after a password reset). */
  signIn: (s: Session) => void;
  /** Signed in with the demo admin account: this build has no API, so admin data lives on this device. */
  demo: boolean;
  addLocalListing: (p: Property, review: LocalListing['review']) => void;
  reviewLocal: (id: number, review: LocalListing['review']) => void;
  setLocalStatus: (leadId: string, status: string) => void;
  /** Replace the signed-in user's details, e.g. after editing the profile; weak: false once the password is changed. */
  setUser: (u: User, extra?: { weak?: boolean }) => void;
}

/**
 * Demo admin login, used only when the app has no API set up (there is no server to check a password against).
 * It opens the admin screens with data from this device. With the API set up, sign-in always goes to the server.
 */
const DEMO = { login: 'admin', password: 'password', token: 'demo' };
const DEMO_USER: User = { id: 0, username: 'admin', name: 'Admin (demo)', email: '', mobile: '', role: 'Agent', staff: true, admin: true };

const Ctx = createContext<Store | null>(null);

const authError = (e: unknown) =>
  e instanceof ApiError
    ? e.noServer ? 'Accounts are not switched on yet in this version of the app. Please call us and we will help you.' : e.message
    : 'Something went wrong. Please try again.';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(EMPTY);
  const [draft, setDraftState] = useState<Requirement>(START_REQ);
  const [ready, setReady] = useState(false);
  const [remote, setProps] = useState<Property[]>([]);
  const [mode, setMode] = useState<Mode | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [details, setDetails] = useState<Record<number, Property>>({});
  const loadingRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const refresh = useCallback(async (hasCache = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setLoadError('');
    try {
      const { mode: m, items } = await fetchListings((partial, pm) => {
        if (!hasCache) { setProps(partial); setMode(pm); }
      });
      setProps(items);
      setMode(m);
      AsyncStorage.setItem(LIST_KEY, JSON.stringify({ at: Date.now(), mode: m, items })).catch(() => {});
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : 'Could not load listings.');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      let fresh = false, cached = false;
      try {
        const [s, d, l] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(DRAFT_KEY), AsyncStorage.getItem(LIST_KEY)]);
        if (s) setState({ ...EMPTY, ...JSON.parse(s) });
        if (d) setDraftState({ ...START_REQ, ...JSON.parse(d) });
        if (l) {
          const c = JSON.parse(l) as { at: number; mode: Mode; items: Property[] };
          if (c.items?.length) {
            setProps(c.items); setMode(c.mode); setLoading(false);
            cached = true;
            fresh = Date.now() - c.at < LIST_TTL;
          }
        }
      } catch {
        // first run or unreadable storage: keep defaults
      }
      setReady(true);
      if (!fresh) refresh(cached);
    })();
  }, [refresh]);

  useEffect(() => { if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}); }, [state, ready]);
  useEffect(() => { if (ready) AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft)).catch(() => {}); }, [draft, ready]);

  const token = state.session?.token ?? null;
  const user = state.session?.user ?? null;
  const demo = token === DEMO.token;

  // Listings added in demo mode show first, then the website's.
  const props = useMemo(
    () => [...state.mine.filter(m => m.review === 'live').map(m => m.p), ...remote],
    [state.mine, remote],
  );

  // The demo login stops once our API is in use: sign in with a real account instead.
  useEffect(() => {
    if (demo && mode === 'api') setState(s => ({ ...s, session: null }));
  }, [demo, mode]);

  // Check the saved sign-in is still valid, and pick up role or staff changes made by an admin.
  useEffect(() => {
    if (!ready || !token || token === DEMO.token) return;
    apiMe(token)
      .then(u => setState(s => (s.session?.token === token ? { ...s, session: { ...s.session, user: u } } : s)))
      .catch(e => { if (e instanceof ApiError && e.status === 401) setState(s => ({ ...s, session: null })); });
  }, [ready, token]);

  /** The signed-in user's token for the website, never the demo one. */
  const serverToken = () => {
    const t = stateRef.current.session?.token;
    return t && t !== DEMO.token ? t : undefined;
  };

  // Send anything that was saved while the server could not be reached.
  const flushing = useRef(false);
  const flush = useCallback(async () => {
    if (flushing.current || !stateRef.current.outbox.length) return;
    flushing.current = true;
    const sent: Outbox[] = [];
    for (const o of stateRef.current.outbox) {
      try { await sendLead(o.path, o.body, serverToken()); sent.push(o); }
      catch (e) { if (!(e instanceof ApiError) || e.offline || e.noServer || e.status >= 500) break; sent.push(o); /* rejected for good: drop it */ }
    }
    if (sent.length) setState(s => ({ ...s, outbox: s.outbox.filter(o => !sent.includes(o)) }));
    flushing.current = false;
  }, []);
  useEffect(() => { if (ready && mode === 'api') flush(); }, [ready, mode, flush]);

  const submit = useCallback(async (path: Outbox['path'], body: Record<string, unknown>): Promise<Sent> => {
    try {
      await sendLead(path, { ...body, website: '' }, serverToken());
      return 'sent';
    } catch (e) {
      if (e instanceof ApiError && !e.offline && !e.noServer && e.status < 500) throw e; // a real validation error: show it
      setState(s => ({ ...s, outbox: [...s.outbox, { path, body: { ...body, website: '' }, at: today() }] }));
      return 'queued';
    }
  }, []);

  const byId = useCallback((id: number) => details[id] ?? props.find(p => p.id === id), [props, details]);
  const loadDetail = useCallback(async (id: number) => {
    if (id < 0) return null; // a demo listing kept on this device
    try {
      const d = await fetchDetail(id, mode, serverToken());
      setDetails(x => ({ ...x, [id]: d }));
      return d;
    } catch {
      return null;
    }
  }, [mode]);

  const { cities, areaMap } = useMemo(() => {
    const n = new Map<string, number>();
    const areas = new Map<string, Map<string, number>>();
    for (const p of props) {
      if (!p.city) continue;
      n.set(p.city, (n.get(p.city) ?? 0) + 1);
      if (p.area && p.area !== p.city) {
        const m = areas.get(p.city) ?? new Map<string, number>();
        m.set(p.area, (m.get(p.area) ?? 0) + 1);
        areas.set(p.city, m);
      }
    }
    const list = [...n].map(([name, k]) => ({ name, n: k })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    return { cities: list, areaMap: areas };
  }, [props]);
  const areasIn = useCallback(
    (city: string) => [...(areaMap.get(city) ?? new Map<string, number>())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([a]) => a),
    [areaMap],
  );

  const setDraft = useCallback((r: Requirement) => setDraftState({ ...r, id: 'draft', mine: true }), []);
  const patchDraft = useCallback((p: Partial<Requirement>) => setDraftState(d => ({ ...d, ...p })), []);

  const saveReq = useCallback(async (r: Requirement, matches: number[]) => {
    const res = await submit('requirements', {
      name: r.name.trim(), phone: r.phone.trim(), email: stateRef.current.session?.user.email ?? '', city: r.city, areas: r.areas,
      min: r.min, max: r.max, bhk: r.bhk, type: r.type, listing: r.listing, sqft: r.sqft, poss: r.poss,
      amen: r.amen.map(k => AM[k]?.label ?? k), matches: matches.slice(0, 10),
    });
    setState(s => ({ ...s, reqs: [{ ...r, id: 'r' + Date.now(), at: today(), mine: true }, ...s.reqs] }));
    return res;
  }, [submit]);
  const delReq = useCallback((id: string) => setState(s => ({ ...s, reqs: s.reqs.filter(r => r.id !== id) })), []);

  const addEnq = useCallback(async (e: Omit<Enquiry, 'at'>) => {
    const res = await submit('enquiries', { ...e });
    setState(s => ({ ...s, enq: [{ ...e, id: 'e' + Date.now(), at: today() }, ...s.enq].slice(0, 50) }));
    return res;
  }, [submit]);

  const toggleFav = useCallback((id: number) => {
    const adding = !stateRef.current.favs.includes(id);
    setState(s => ({ ...s, favs: adding ? [...s.favs, id] : s.favs.filter(x => x !== id) }));
    return adding;
  }, []);

  const toggleCompare = useCallback((id: number) => {
    const cur = stateRef.current.compare;
    if (cur.includes(id)) {
      setState(s => ({ ...s, compare: s.compare.filter(x => x !== id) }));
      return 'removed' as const;
    }
    if (cur.length >= 3) return 'full' as const;
    setState(s => ({ ...s, compare: [...s.compare, id] }));
    return 'added' as const;
  }, []);
  const clearCompare = useCallback(() => setState(s => ({ ...s, compare: [] })), []);

  const register = useCallback(async (u: { username: string; email: string; mobile: string; role: Role; password: string }) => {
    try {
      const session = await apiRegister({ ...u, username: u.username.trim(), email: u.email.trim(), mobile: u.mobile.trim() });
      setState(s => ({ ...s, session }));
      return null;
    } catch (e) { return authError(e); }
  }, []);

  const login = useCallback(async (id: string, password: string): Promise<{ error?: string; user?: User }> => {
    try {
      const session = await apiLogin(id.trim(), password);
      setState(s => ({ ...s, session }));
      return { user: session.user };
    } catch (e) {
      if (e instanceof ApiError && e.noServer && id.trim().toLowerCase() === DEMO.login && password.trim().toLowerCase() === DEMO.password) {
        setState(s => ({ ...s, session: { token: DEMO.token, user: DEMO_USER } }));
        return { user: DEMO_USER };
      }
      return { error: authError(e) };
    }
  }, []);

  const signIn = useCallback((session: Session) => setState(s => ({ ...s, session })), []);

  const logout = useCallback(() => {
    const t = stateRef.current.session?.token;
    if (t && t !== DEMO.token) apiLogout(t);
    setState(s => ({ ...s, session: null }));
  }, []);

  const addLocalListing = useCallback((p: Property, review: LocalListing['review']) => {
    const by = stateRef.current.session?.user.username ?? '';
    setState(s => ({ ...s, mine: [{ p, review, by, at: today() }, ...s.mine] }));
  }, []);
  const reviewLocal = useCallback((id: number, review: LocalListing['review']) => {
    setState(s => ({ ...s, mine: s.mine.map(m => (m.p.id === id ? { ...m, review } : m)) }));
  }, []);
  const setLocalStatus = useCallback((leadId: string, status: string) => {
    setState(s => ({ ...s, leadStatus: { ...s.leadStatus, [leadId]: status } }));
  }, []);

  const setUser = useCallback((u: User, extra?: { weak?: boolean }) =>
    setState(s => (s.session ? { ...s, session: { ...s.session, ...extra, user: u } } : s)), []);

  const value = useMemo<Store>(() => ({
    ready, state, props, loading, loadError, mode, refresh: () => refresh(remote.length > 0), byId, loadDetail, cities, areasIn,
    draft, setDraft, patchDraft, saveReq, delReq, addEnq, toggleFav, toggleCompare, clearCompare, user, token, register, login, logout, signIn,
    demo, addLocalListing, reviewLocal, setLocalStatus, setUser,
  }), [ready, state, props, remote, loading, loadError, mode, refresh, byId, loadDetail, cities, areasIn, draft, setDraft, patchDraft, saveReq, delReq, addEnq,
    toggleFav, toggleCompare, clearCompare, user, token, register, login, logout, signIn, demo, addLocalListing, reviewLocal, setLocalStatus, setUser]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
