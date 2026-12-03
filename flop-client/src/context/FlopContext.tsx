import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  subscribeHttpTraces,
  type HttpTraceEntry,
} from '../services/api';

export type UserRole =
  | 'INDIVIDU'
  | 'UMKM'
  | 'MERCHANT_B2B'
  | 'MITRA_OJK'
  | 'OPS_FINANCE'
  | 'OPS_CS';

export interface AuthUser {
  id: string;
  user_code: string;
  username: string;
  display_name: string;
  business_name: string | null;
  email: string;
  phone_masked: string;
  nik_masked: string;
  role: UserRole;
  kyc_status: 'UNVERIFIED' | 'VERIFIED' | 'REJECTED';
  status: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  related_code?: string;
  read: boolean;
  correlation_id: string;
  created_at: string;
}

export interface InspectorFeedData {
  simulation_flags: {
    redis_down: boolean;
    bank_mode: 'NORMAL' | 'TIMEOUT' | 'DOWN';
    circuit_breaker: {
      state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
      consecutive_failures: number;
    };
  };
  idempotency_summary: {
    redis_entries: number;
    mock_db_records: number;
    latest_records: Array<{
      idempotency_key: string;
      endpoint: string;
      status: string;
      response_status: number | null;
    }>;
  };
  outbox_and_kafka: {
    total_outbox: number;
    unpublished_outbox: number;
    processed_events_l4: number;
    dlq_pending: number;
    latest_events: Array<{
      event_id: string;
      topic: string;
      event_type: string;
      correlation_id: string;
      published_at: string | null;
    }>;
  };
  pending_bank_transactions: Array<{
    transaction_code: string;
    external_ref_id: string | null;
    amount: number;
    correlation_id: string;
  }>;
}

interface FlopContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  token: string | null;
  user: AuthUser | null;
  balance: number;
  notifications: NotificationItem[];
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
  httpTraces: HttpTraceEntry[];
  inspectorFeed: InspectorFeedData | null;
  toast: { message: string; kind: 'info' | 'success' | 'error' } | null;
  showToast: (message: string, kind?: 'info' | 'success' | 'error') => void;
  loginAs: (username: string, password?: string) => Promise<{ ok: boolean; user?: AuthUser; error?: string }>;
  setSessionDirect: (token: string, user: AuthUser, balance: number) => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  refreshInspectorFeed: () => Promise<void>;
  resetDemoState: () => Promise<void>;
}

const FlopContext = createContext<FlopContextValue | null>(null);

export function FlopProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('flop_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('flop_token'));
  const [user, setUser] = useState<AuthUser | null>(() => {
    const raw = localStorage.getItem('flop_user');
    try {
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [balance, setBalance] = useState<number>(0);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [httpTraces, setHttpTraces] = useState<HttpTraceEntry[]>([]);
  const [inspectorFeed, setInspectorFeed] = useState<InspectorFeedData | null>(null);
  const [toast, setToast] = useState<{ message: string; kind: 'info' | 'success' | 'error' } | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('flop_theme', theme);
  }, [theme]);

  useEffect(() => {
    return subscribeHttpTraces((entry) => {
      setHttpTraces((prev) => [entry, ...prev].slice(0, 15));
    });
  }, []);

  const showToast = useCallback((message: string, kind: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const refreshInspectorFeed = useCallback(async () => {
    const res = await apiRequest<InspectorFeedData>('/ops/inspector-feed', { silentTrace: true });
    if (res.ok) {
      setInspectorFeed(res.data);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!token) return;
    const [meRes, wltRes] = await Promise.all([
      apiRequest<{ user: AuthUser }>('/me', { token, silentTrace: true }),
      apiRequest<{ wallet: { balance: number } | null; notifications: NotificationItem[] }>('/wallets/me', {
        token,
        silentTrace: true,
      }),
    ]);
    if (meRes.ok) {
      setUser(meRes.data.user);
      localStorage.setItem('flop_user', JSON.stringify(meRes.data.user));
    } else if (meRes.status === 401) {
      setToken(null);
      setUser(null);
      localStorage.removeItem('flop_token');
      localStorage.removeItem('flop_user');
    }
    if (wltRes.ok) {
      setBalance(wltRes.data.wallet?.balance ?? 0);
      setNotifications(wltRes.data.notifications ?? []);
    }
    await refreshInspectorFeed();
  }, [token, refreshInspectorFeed]);

  useEffect(() => {
    refreshProfile();
    refreshInspectorFeed();
  }, [refreshProfile, refreshInspectorFeed]);

  // Keep inspector feed updated after HTTP calls
  useEffect(() => {
    if (httpTraces.length > 0) {
      refreshInspectorFeed();
    }
  }, [httpTraces.length, refreshInspectorFeed]);

  const setSessionDirect = useCallback((newToken: string, newUser: AuthUser, newBalance: number) => {
    setToken(newToken);
    setUser(newUser);
    setBalance(newBalance);
    localStorage.setItem('flop_token', newToken);
    localStorage.setItem('flop_user', JSON.stringify(newUser));
  }, []);

  const loginAs = useCallback(
    async (username: string, password = 'password123') => {
      const res = await apiRequest<{
        access_token: string;
        user: AuthUser;
        wallet_balance: number;
      }>('/auth/login', {
        method: 'POST',
        body: { username, password },
      });
      if (!res.ok) {
        return { ok: false, error: res.problem.detail };
      }
      setSessionDirect(res.data.access_token, res.data.user, res.data.wallet_balance);
      await refreshInspectorFeed();
      return { ok: true, user: res.data.user };
    },
    [setSessionDirect, refreshInspectorFeed],
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setBalance(0);
    setNotifications([]);
    localStorage.removeItem('flop_token');
    localStorage.removeItem('flop_user');
  }, []);

  const resetDemoState = useCallback(async () => {
    await apiRequest('/ops/reset-demo', { method: 'POST' });
    setHttpTraces([]);
    if (user) {
      await loginAs(user.username);
    }
    await refreshInspectorFeed();
    showToast('Simulasi & Hardcoded Mock DB di-reset ke seed awal.', 'info');
  }, [user, loginAs, refreshInspectorFeed, showToast]);

  return (
    <FlopContext.Provider
      value={{
        theme,
        toggleTheme,
        token,
        user,
        balance,
        notifications,
        inspectorOpen,
        setInspectorOpen,
        httpTraces,
        inspectorFeed,
        toast,
        showToast,
        loginAs,
        setSessionDirect,
        logout,
        refreshProfile,
        refreshInspectorFeed,
        resetDemoState,
      }}
    >
      {children}
    </FlopContext.Provider>
  );
}

export function useFlop() {
  const ctx = useContext(FlopContext);
  if (!ctx) throw new Error('useFlop must be used inside FlopProvider');
  return ctx;
}

