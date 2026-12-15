import { useEffect, useRef, useState } from 'react';
import { Icon } from './primitives.tsx';

export function UpdateNotice() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [applying, setApplying] = useState(false);
  const applyRequested = useRef(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    let active = true;
    let registration: ServiceWorkerRegistration | undefined;
    let worker: ServiceWorker | null = null;
    const changed = () => { if (applyRequested.current) window.location.reload(); };
    const installed = () => {
      if (worker?.state === 'installed' && registration?.waiting && navigator.serviceWorker.controller) setWaiting(registration.waiting);
    };
    const found = () => {
      worker?.removeEventListener('statechange', installed);
      worker = registration?.installing ?? null;
      worker?.addEventListener('statechange', installed);
      installed();
    };
    const check = () => { if (document.visibilityState === 'visible') void registration?.update().catch(() => undefined); };
    navigator.serviceWorker.addEventListener('controllerchange', changed);
    document.addEventListener('visibilitychange', check);
    void navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((result) => {
      if (!active) return;
      registration = result;
      if (result.waiting && navigator.serviceWorker.controller) setWaiting(result.waiting);
      result.addEventListener('updatefound', found);
      found();
      check();
    }).catch(() => undefined);
    return () => {
      active = false;
      navigator.serviceWorker.removeEventListener('controllerchange', changed);
      document.removeEventListener('visibilitychange', check);
      registration?.removeEventListener('updatefound', found);
      worker?.removeEventListener('statechange', installed);
    };
  }, []);

  if (!waiting) return null;
  return <aside className="update-notice panel" role="status">
    <Icon name="download" size={22}/>
    <div><strong>Actualizare disponibilă</strong><p>Progresul tău rămâne salvat.</p></div>
    <button className="button primary small" disabled={applying} onClick={() => {
      applyRequested.current = true;
      setApplying(true);
      waiting.postMessage('APPLY_UPDATE');
    }}>{applying ? 'Se actualizează…' : 'Actualizează'}</button>
  </aside>;
}
