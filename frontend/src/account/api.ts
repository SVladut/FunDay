import { z } from 'zod';
import { syncPageSchema, type Mutation } from './sync-model.ts';

const apiOrigin = (import.meta.env?.VITE_API_URL ?? '').replace(/\/+$/, '');
const headerAuth = import.meta.env?.VITE_AUTH_TRANSPORT === 'header';
export const accountsEnabled = Boolean(apiOrigin);
const identityKey = 'funday-account';
const refreshKey = 'funday-session';
const profileSchema = z.object({
  id: z.uuid(), email: z.string(), timezone: z.string(), emailVerified: z.boolean(), demo: z.boolean(),
});
const tokensSchema = z.object({ accessToken: z.string().min(1), refreshToken: z.string().nullable().optional(), user: profileSchema });
const problemSchema = z.object({ code: z.string().optional() });
const sessionSchema = z.object({
  id: z.uuid(), name: z.string(), current: z.boolean(), createdAt: z.string(), updatedAt: z.string(),
});
export type AccountProfile = z.infer<typeof profileSchema>;
export type AccountSession = z.infer<typeof sessionSchema>;

export class ClientError extends Error {
  constructor(readonly status: number, readonly code?: string) { super(code ?? `HTTP ${status}`); }
}

let accessToken = '';
let activeOwner = '';
let refreshing: Promise<AccountProfile> | null = null;
let sessionGeneration = 0;
const sessionListeners = new Set<() => void>();

function saveIdentity(profile: AccountProfile | null) {
  try {
    if (profile) localStorage.setItem(identityKey, JSON.stringify(profile));
    else localStorage.removeItem(identityKey);
  } catch { /* The active session can still work without browser storage. */ }
}

export function cachedIdentity() {
  try { return profileSchema.parse(JSON.parse(localStorage.getItem(identityKey) ?? 'null')); }
  catch { return null; }
}

function loadRefreshToken() {
  try { return sessionStorage.getItem(refreshKey) ?? ''; } catch { return ''; }
}

function saveRefreshToken(value: string | null) {
  try {
    if (value) sessionStorage.setItem(refreshKey, value);
    else sessionStorage.removeItem(refreshKey);
  } catch { /* Header-mode sessions may require login again after reload. */ }
}

async function send(path: string, method = 'GET', body?: unknown, token = '', refresh = ''): Promise<unknown> {
  const headers = new Headers({ Accept: 'application/json, application/problem+json', 'X-Quest-Client': 'web' });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (refresh) headers.set('X-Refresh-Token', refresh);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${apiOrigin}/api/v1${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      credentials: headerAuth ? 'omit' : 'include', cache: 'no-store', signal: controller.signal,
    });
    if (!response.ok) {
      const problem = problemSchema.safeParse(await response.json().catch(() => null));
      throw new ClientError(response.status, problem.success ? problem.data.code : undefined);
    }
    const contents = await response.text();
    return contents ? JSON.parse(contents) as unknown : null;
  } finally {
    clearTimeout(timeout);
  }
}

function remember(response: unknown, generation: number) {
  if (generation !== sessionGeneration) throw new ClientError(401, 'unauthorized');
  const tokens = tokensSchema.parse(response);
  accessToken = tokens.accessToken;
  activeOwner = tokens.user.id;
  saveIdentity(tokens.user);
  if (headerAuth) saveRefreshToken(tokens.refreshToken ?? null);
  return tokens.user;
}

export function forgetSession(notify = false) {
  sessionGeneration++;
  accessToken = '';
  activeOwner = '';
  saveIdentity(null);
  saveRefreshToken(null);
  if (notify) sessionListeners.forEach((listener) => listener());
}

export function onSessionLost(listener: () => void) {
  sessionListeners.add(listener);
  return () => { sessionListeners.delete(listener); };
}

export function refreshSession() {
  if (!refreshing) {
    const generation = sessionGeneration;
    const refresh = headerAuth ? loadRefreshToken() : '';
    if (headerAuth && !refresh) return Promise.reject(new ClientError(401, 'unauthorized'));
    const request = () => send('/auth/refresh', 'POST', undefined, '', refresh);
    refreshing = (navigator.locks ? navigator.locks.request('funday-refresh', request) : request())
      .then((response) => remember(response, generation))
      .catch((error: unknown) => {
        if (error instanceof ClientError && error.status === 401 && generation === sessionGeneration) forgetSession(true);
        throw error;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

async function authorized(path: string, method = 'GET', body?: unknown, expectedOwner?: string) {
  const checkOwner = () => {
    if (expectedOwner && activeOwner !== expectedOwner) throw new ClientError(403, 'account_changed');
  };
  if (!accessToken) await refreshSession();
  checkOwner();
  const offered = accessToken;
  try {
    return await send(path, method, body, offered);
  } catch (error) {
    if (!(error instanceof ClientError) || error.status !== 401) throw error;
    if (offered === accessToken) await refreshSession();
    checkOwner();
    return await send(path, method, body, accessToken);
  }
}

const form = (email: string, password: string) => ({
  email, password, deviceName: /iPhone|iPad/.test(navigator.userAgent) ? 'Safari pe iPhone sau iPad' : 'Browser',
  headerRefresh: headerAuth,
});

export const accountApi = {
  login: async (email: string, password: string) => {
    sessionGeneration++;
    const generation = sessionGeneration;
    return remember(await send('/auth/login', 'POST', form(email, password)), generation);
  },
  register: (email: string, password: string) => send('/auth/register', 'POST', form(email, password)),
  forgot: (email: string) => send('/auth/forgot-password', 'POST', { email }),
  reset: (token: string, password: string) => send('/auth/reset-password', 'POST', { token, password }),
  verify: (token: string) => send('/auth/verify-email', 'POST', { token }),
  sessions: async (): Promise<AccountSession[]> => z.array(sessionSchema).parse(await authorized('/auth/sessions')),
  revoke: (id: string) => authorized(`/auth/sessions/${encodeURIComponent(id)}`, 'DELETE'),
  logout: (all = false) => authorized(all ? '/auth/logout-all' : '/auth/logout', 'POST'),
  changePassword: (currentPassword: string, newPassword: string) => authorized('/me/password', 'PUT', { currentPassword, newPassword }),
  exportData: () => authorized('/me/export'),
  deleteAccount: (password: string) => authorized('/me', 'DELETE', { password }),
  async sync(cursor: number, mutations: Mutation[], owner: string) {
    return syncPageSchema.parse(mutations.length ? await authorized('/sync', 'POST', { cursor, mutations }, owner)
      : await authorized(`/sync?cursor=${cursor}`, 'GET', undefined, owner));
  },
};
