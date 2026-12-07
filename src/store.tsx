import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Enquiry, LISTINGS, Property, Requirement, Role, SEED, START_REQ, State, User } from './data';
import { match, today } from './match';

const KEY = 'nivaas.v2';
const DRAFT_KEY = 'nivaas.v2.draft';

interface Store {
  ready: boolean;
  state: State;
  props: Property[];
  byId: (id: number) => Property | undefined;
  draft: Requirement;
  setDraft: (r: Requirement) => void;
  patchDraft: (p: Partial<Requirement>) => void;
  saveReq: (r: Requirement) => void;
  delReq: (id: string) => void;
  addEnq: (e: Omit<Enquiry, 'at'>) => void;
  /** Adds a listing and returns the saved requirements it fits. */
  addListing: (p: Omit<Property, 'id' | 'added'>) => Requirement[];
  toggleFav: (id: number) => boolean;
  toggleCompare: (id: number) => 'added' | 'removed' | 'full';
  clearCompare: () => void;
  user: User | null;
  register: (u: { username: string; email: string; mobile: string; role: Role; password: string }) => Promise<string | null>;
  login: (id: string, password: string) => Promise<string | null>;
  logout: () => void;
}

const Ctx = createContext<Store | null>(null);
const hash = (u: string, p: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${u.toLowerCase()}:${p}`);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(SEED);
  const [draft, setDraftState] = useState<Requirement>(START_REQ);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [s, d] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem(DRAFT_KEY)]);
        if (s) setState({ ...SEED, ...JSON.parse(s) });
        if (d) setDraftState({ ...START_REQ, ...JSON.parse(d) });
      } catch {
        // first run or unreadable storage: keep defaults
      }
      setReady(true);
    })();
  }, []);

  useEffect(() => { if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}); }, [state, ready]);
  useEffect(() => { if (ready) AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft)).catch(() => {}); }, [draft, ready]);

  const props = useMemo(() => LISTINGS.concat(state.extra), [state.extra]);
  const byId = useCallback((id: number) => props.find(p => p.id === id), [props]);
  const user = useMemo(() => state.users.find(u => u.username === state.session) ?? null, [state.users, state.session]);

  const setDraft = useCallback((r: Requirement) => setDraftState({ ...r, id: 'draft', mine: true }), []);
  const patchDraft = useCallback((p: Partial<Requirement>) => setDraftState(d => ({ ...d, ...p })), []);

  const saveReq = useCallback((r: Requirement) => {
    setState(s => ({ ...s, reqs: [{ ...r, id: 'r' + Date.now(), at: today(), mine: true }, ...s.reqs] }));
  }, []);
  const delReq = useCallback((id: string) => setState(s => ({ ...s, reqs: s.reqs.filter(r => r.id !== id) })), []);
  const addEnq = useCallback((e: Omit<Enquiry, 'at'>) => setState(s => ({ ...s, enq: [{ ...e, at: today() }, ...s.enq] })), []);

  const addListing = useCallback((p: Omit<Property, 'id' | 'added'>) => {
    const full: Property = { ...p, id: 1000 + (Date.now() % 1e8), added: today() };
    setState(s => ({ ...s, extra: [full, ...s.extra] }));
    return state.reqs.filter(r => (match(r, full)?.s ?? 0) >= 60);
  }, [state.reqs]);

  const toggleFav = useCallback((id: number) => {
    const adding = !state.favs.includes(id);
    setState(s => ({ ...s, favs: adding ? [...s.favs, id] : s.favs.filter(x => x !== id) }));
    return adding;
  }, [state.favs]);

  const toggleCompare = useCallback((id: number) => {
    if (state.compare.includes(id)) {
      setState(s => ({ ...s, compare: s.compare.filter(x => x !== id) }));
      return 'removed' as const;
    }
    if (state.compare.length >= 3) return 'full' as const;
    setState(s => ({ ...s, compare: [...s.compare, id] }));
    return 'added' as const;
  }, [state.compare]);
  const clearCompare = useCallback(() => setState(s => ({ ...s, compare: [] })), []);

  const register = useCallback(async (u: { username: string; email: string; mobile: string; role: Role; password: string }) => {
    const name = u.username.trim();
    if (state.users.some(x => x.username.toLowerCase() === name.toLowerCase())) return 'That username is taken.';
    if (state.users.some(x => x.email.toLowerCase() === u.email.trim().toLowerCase())) return 'An account with that email already exists.';
    const h = await hash(name, u.password);
    setState(s => ({ ...s, users: [...s.users, { username: name, email: u.email.trim(), mobile: u.mobile.trim(), role: u.role, hash: h }], session: name }));
    return null;
  }, [state.users]);

  const login = useCallback(async (id: string, password: string) => {
    const k = id.trim().toLowerCase();
    const u = state.users.find(x => x.username.toLowerCase() === k || x.email.toLowerCase() === k);
    if (!u || (await hash(u.username, password)) !== u.hash) return 'Username or password is incorrect.';
    setState(s => ({ ...s, session: u.username }));
    return null;
  }, [state.users]);

  const logout = useCallback(() => setState(s => ({ ...s, session: null })), []);

  const value = useMemo<Store>(() => ({
    ready, state, props, byId, draft, setDraft, patchDraft, saveReq, delReq, addEnq, addListing,
    toggleFav, toggleCompare, clearCompare, user, register, login, logout,
  }), [ready, state, props, byId, draft, setDraft, patchDraft, saveReq, delReq, addEnq, addListing, toggleFav, toggleCompare, clearCompare, user, register, login, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
