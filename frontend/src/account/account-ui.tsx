import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { APP_NAME } from '../content/game.ts';
import { timezoneSchema } from '../domain/state.ts';
import { GameProvider, useGame } from '../ui/game-context.tsx';
import { Field, Icon, SectionTitle } from '../ui/primitives.tsx';
import { accountApi, accountsEnabled, cachedIdentity, ClientError, forgetSession, onSessionLost, refreshSession, type AccountProfile } from './api.ts';
import { accountCopy as copy, accountError } from './copy.ts';
import { AccountStore } from './sync-store.ts';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const userKey = ['account'] as const;
interface AccountContextValue {
  profile: AccountProfile | null;
  store?: AccountStore;
  onlineSignIn?: () => void;
  signOut?: () => void;
}
const AccountContext = createContext<AccountContextValue>({ profile: null });
export const useAccount = () => useContext(AccountContext);

function routeToken() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  return { reset: fragment.get('reset'), verify: fragment.get('verify') };
}

function AccessScreen({ connect, guest }: { connect: (profile: AccountProfile) => void; guest: () => void }) {
  const [token] = useState(routeToken);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset' | 'verify'>(token.reset ? 'reset' : token.verify ? 'verify' : 'login');
  const [notice, setNotice] = useState('');
  const action = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      if (mode === 'login' || mode === 'register') {
        if (mode === 'register') await accountApi.register(email, password);
        return accountApi.login(email, password);
      }
      if (mode === 'forgot') { await accountApi.forgot(email); setNotice(copy.recoverySent); }
      if (mode === 'reset' && token.reset) { await accountApi.reset(token.reset, password); setNotice(copy.savedPassword); }
      if (mode === 'verify' && token.verify) { await accountApi.verify(token.verify); setNotice(copy.verifiedEmail); }
      history.replaceState(history.state, '', '#azi');
      setMode('login');
      return null;
    },
    onSuccess: (profile) => { if (profile) connect(profile); },
  });
  const title = { login: copy.login, register: copy.register, forgot: copy.forgot, reset: copy.newPassword, verify: 'Confirmă adresa de e-mail' }[mode];
  const emailNeeded = mode !== 'reset' && mode !== 'verify';
  const passwordNeeded = mode !== 'forgot' && mode !== 'verify';
  function choose(next: typeof mode) { action.reset(); setNotice(''); setMode(next); }
  return <main className="account-entry">
    <span className="brand"><span className="brand-icon"><Icon name="sparkle" size={22}/></span><strong>{APP_NAME}</strong></span>
    <section className="panel detail-card stack">
      <h1>{title}</h1>
      {notice && <p className="mini-note" role="status">{notice}</p>}
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        action.mutate({ email: String(values.get('email') ?? ''), password: String(values.get('password') ?? '') });
      }}>
        {emailNeeded && <Field label={copy.email}><input type="email" name="email" autoComplete="email" required maxLength={254}/></Field>}
        {passwordNeeded && <Field label={copy.password}><input type="password" name="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required maxLength={256} minLength={mode === 'login' ? undefined : 10}/></Field>}
        {(mode === 'register' || mode === 'reset') && <p className="subtle">{copy.passwordPolicy}</p>}
        {action.isError && <p className="mini-note" role="alert">{accountError(action.error, mode === 'login' || mode === 'register')}</p>}
        <button className="button primary wide" disabled={action.isPending}>{action.isPending ? copy.busy : mode === 'forgot' ? copy.sendLink : mode === 'reset' ? 'Salvează parola' : title}</button>
      </form>
      <div className="group">
        {mode !== 'login' && <button className="button ghost small" onClick={() => choose('login')}>{copy.login}</button>}
        {mode === 'login' && <><button className="button secondary small" onClick={() => choose('register')}>{copy.register}</button><button className="button ghost small" onClick={() => choose('forgot')}>{copy.forgot}</button></>}
      </div>
      <button className="button ghost" onClick={guest}>{copy.guest}</button>
    </section>
  </main>;
}

function Connected({ profile, signOut, children }: { profile: AccountProfile; signOut: () => void; children: ReactNode }) {
  const store = useMemo(() => new AccountStore(profile), [profile]);
  useSyncExternalStore(store.subscribe, store.getVersion);
  useEffect(() => {
    const sync = () => { if (document.visibilityState === 'visible') void store.flush(); };
    void store.flush();
    const interval = window.setInterval(sync, 30_000);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('online', sync);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('online', sync);
      store.stop();
    };
  }, [store]);
  if (!store.ready) return <main className="account-entry"><section className="panel detail-card stack">
    <h1>{copy.account}</h1><p role="status">{store.connection === 'loading' ? copy.loading : copy.noConnection}</p>
    <button className="button primary" onClick={() => void store.flush()}>{copy.retry}</button>
    <button className="button ghost" onClick={() => void accountApi.logout().then(signOut).catch(() => undefined)}>{copy.logout}</button>
  </section></main>;
  return <AccountContext.Provider value={{ profile, store, signOut }}><GameProvider store={store}>{children}</GameProvider></AccountContext.Provider>;
}

function RoutedAccount({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [guest, setGuest] = useState(false);
  const { data: user, isPending } = useQuery({
    queryKey: userKey, staleTime: Infinity, enabled: !guest,
    queryFn: async () => {
      const links = routeToken();
      if (links.reset || links.verify) return null;
      if (!navigator.onLine) return cachedIdentity();
      try { return await refreshSession(); }
      catch (error) {
        if (error instanceof ClientError && error.status === 401) { forgetSession(); return null; }
        return cachedIdentity();
      }
    },
  });
  useEffect(() => onSessionLost(() => { client.setQueryData(userKey, null); }), [client]);
  if (guest) return <AccountContext.Provider value={{ profile: null, onlineSignIn: () => { setGuest(false); } }}><GameProvider>{children}</GameProvider></AccountContext.Provider>;
  if (isPending) return <main className="account-entry"><p role="status">{copy.loading}</p><button className="button ghost" onClick={() => setGuest(true)}>{copy.guest}</button></main>;
  if (!user) return <AccessScreen connect={(profile) => {
    client.setQueryData(userKey, profile);
    history.replaceState(history.state, '', '#azi');
  }} guest={() => setGuest(true)}/>;
  return <Connected key={user.id} profile={user} signOut={() => { forgetSession(); client.removeQueries({ queryKey: ['sessions'] }); client.setQueryData(userKey, null); }}>
    {children}
  </Connected>;
}

export function AccountGate({ children }: { children: ReactNode }) {
  return accountsEnabled ? <QueryClientProvider client={queryClient}><RoutedAccount>{children}</RoutedAccount></QueryClientProvider>
    : <GameProvider>{children}</GameProvider>;
}

function download(value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'funday-cont.json';
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AccountPanel() {
  const account = useAccount();
  if (!account.profile) return account.onlineSignIn ? <section className="panel detail-card stack">
    <SectionTitle title={copy.account}/><button className="button secondary" onClick={account.onlineSignIn}>{copy.signIn}</button>
  </section> : null;
  return <SignedInPanel profile={account.profile} store={account.store!} signOut={account.signOut!}/>;
}

function SignedInPanel({ profile, store, signOut }: { profile: AccountProfile; store: AccountStore; signOut: () => void }) {
  const game = useGame();
  const client = useQueryClient();
  const [panel, setPanel] = useState<'password' | 'delete' | null>(null);
  const [zone, setZone] = useState(game.state.settings.timezone);
  const [zoneInvalid, setZoneInvalid] = useState(false);
  const devices = useQuery({ queryKey: ['sessions', profile.id], queryFn: accountApi.sessions, enabled: navigator.onLine });
  const action = useMutation({ mutationFn: async (run: () => Promise<void>) => run() });
  return <section className="panel detail-card stack">
    <SectionTitle title={copy.account}/>
    <p>{profile.email} <span className="subtle">· {profile.emailVerified ? copy.verified : copy.unverified}</span></p>
    <p className="mini-note" role="status">{store.connection === 'synced' ? copy.synced : store.connection === 'error' ? copy.syncError : copy.waiting}
      {store.pending > 0 && ` (${store.pending})`}</p>
    {store.connection !== 'synced' && <button className="button ghost small" onClick={() => void store.flush()}>{copy.retry}</button>}
    <form className="inline-form" onSubmit={(event) => {
      event.preventDefault();
      const value = zone.trim();
      if (!timezoneSchema.safeParse(value).success) { setZoneInvalid(true); return; }
      setZoneInvalid(false);
      const canonical = new Intl.DateTimeFormat('ro', { timeZone: value }).resolvedOptions().timeZone;
      game.settings({ timezone: canonical });
      setZone(canonical);
    }}><Field label={copy.timezone}><input value={zone} maxLength={64} required onChange={(event) => setZone(event.target.value)}/></Field>
      <button className="button secondary">Salvează</button></form>
    {zoneInvalid && <p className="subtle" role="alert">{copy.timezoneInvalid}</p>}
    <details><summary>{copy.privacy}</summary><p className="subtle">{copy.privacyNote}</p></details>
    <details><summary>{copy.sessions}</summary>
      {devices.data?.map((device) => <div className="list-item" key={device.id}><span>{device.name}{device.current ? ' · Sesiunea curentă' : ''}</span>
        {!device.current && <button className="button ghost small" disabled={action.isPending} onClick={() => action.mutate(async () => {
          await accountApi.revoke(device.id);
          await client.invalidateQueries({ queryKey: ['sessions', profile.id] });
        })}>Închide</button>}</div>)}
      {devices.isError && <p className="subtle">{copy.noConnection}</p>}
    </details>
    {action.isError && <p className="mini-note" role="alert">{accountError(action.error)}</p>}
    <div className="group">
      <button className="button secondary" disabled={action.isPending} onClick={() => action.mutate(async () => {
        await store.flush();
        if (store.pending) throw new Error('Pending synchronization');
        download(await accountApi.exportData());
      })}>{copy.export}</button>
      <button className="button ghost" onClick={() => setPanel('password')}>{copy.change}</button>
      <button className="button danger" onClick={() => setPanel('delete')}>{copy.delete}</button>
    </div>
    {panel && <form className="stack" onSubmit={(event) => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const password = String(fields.get('password') ?? '');
      const next = String(fields.get('next') ?? '');
      action.mutate(async () => {
        if (panel === 'delete') { await accountApi.deleteAccount(password); store.purge(); }
        else await accountApi.changePassword(password, next);
        signOut();
      });
    }}>
      {panel === 'delete' && <p className="subtle">{copy.deleteConfirm}</p>}
      <Field label={copy.password}><input type="password" name="password" required maxLength={256} autoComplete="current-password"/></Field>
      {panel === 'password' && <Field label={copy.newPassword}><input type="password" name="next" required minLength={10} maxLength={256} autoComplete="new-password"/></Field>}
      <div className="group">
        <button className={`button ${panel === 'delete' ? 'danger' : 'primary'}`} disabled={action.isPending}>{panel === 'delete' ? copy.confirm : copy.change}</button>
        <button type="button" className="button ghost" onClick={() => { action.reset(); setPanel(null); }}>{copy.cancel}</button>
      </div>
    </form>}
    <div className="group">
      {([false, true] as const).map((all) => <button className="button ghost small" key={String(all)} disabled={action.isPending} onClick={() => action.mutate(async () => {
        await store.flush();
        await accountApi.logout(all);
        signOut();
      })}>{all ? copy.logoutAll : copy.logout}</button>)}
    </div>
  </section>;
}
