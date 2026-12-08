'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getSupabase } from '@/lib/supabaseClient';
import { api } from '@/lib/api';
import { DEMO_PROFILE } from '@/lib/demo';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, session: null, profile: null, error: null });

  const load = useCallback(async (session) => {
    if (!session) {
      setState({ loading: false, session: null, profile: null, error: null });
      return;
    }
    try {
      const { profile } = await api('/api/me');
      setState({ loading: false, session, profile, error: null });
    } catch (e) {
      setState({ loading: false, session, profile: null, error: e.message });
    }
  }, []);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setState({ loading: false, session: { demo: true }, profile: DEMO_PROFILE, error: null, demo: true });
      return undefined;
    }
    sb.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') {
        // elak deadlock: jangan panggil Supabase terus dalam callback
        setTimeout(() => load(session), 0);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  const signOut = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) return; // mod demo: tiada log keluar
    await sb.auth.signOut();
    setState({ loading: false, session: null, profile: null, error: null });
  }, []);

  return <AuthContext.Provider value={{ ...state, signOut }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
