import { SessionExpiredError, SESSION_EXPIRED_MESSAGE } from '../services/apiFetch';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudSync, Snapshot, hashSnapshot, isEmpty, mergeSnapshots } from '../services/cloudSync';

export interface CloudSyncStatus {
  state: 'idle' | 'syncing' | 'synced' | 'error';
  at?: string;
  message?: string;
}

/**
 * Sincronização automática com o servidor (D1): puxa ao abrir/voltar à app,
 * envia alterações com um pequeno atraso, e junta alterações feitas em dois aparelhos.
 */
export function useCloudSync(snapshot: Snapshot, apply: (s: Snapshot) => void) {
  const [status, setStatus] = useState<CloudSyncStatus>({ state: 'idle' });
  const snapRef = useRef(snapshot);
  snapRef.current = snapshot;
  const applyRef = useRef(apply);
  applyRef.current = apply;

  const metaRef = useRef(CloudSync.getMeta());
  const busy = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setMeta = (version: number, snap: Snapshot) => {
    metaRef.current = { version, hash: hashSnapshot(snap) };
    CloudSync.setMeta(metaRef.current);
  };

  const run = useCallback(async () => {
    if (busy.current) {
      again.current = true;
      return;
    }
    busy.current = true;
    setStatus((s) => ({ ...s, state: 'syncing', message: undefined }));
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        const remote = await CloudSync.pull();
        const local = snapRef.current;
        const meta = metaRef.current;
        const dirty = hashSnapshot(local) !== meta.hash;

        if (remote.version === 0 || !remote.data) {
          if (isEmpty(local)) break;
          const r = await CloudSync.push(0, local);
          if (r.ok) {
            setMeta(r.version, local);
            break;
          }
          continue;
        }

        if (remote.version === meta.version) {
          if (!dirty) break;
          const r = await CloudSync.push(meta.version, local);
          if (r.ok) {
            setMeta(r.version, local);
            break;
          }
          continue;
        }

        // O servidor tem uma versão mais recente.
        if (dirty || (meta.version === 0 && !isEmpty(local))) {
          const merged = mergeSnapshots(remote.data, local);
          const r = await CloudSync.push(remote.version, merged);
          if (r.ok) {
            setMeta(r.version, merged);
            applyRef.current(merged);
            break;
          }
          continue;
        }
        setMeta(remote.version, remote.data);
        applyRef.current(remote.data);
        break;
      }
      setStatus({ state: 'synced', at: new Date().toISOString() });
    } catch (e) {
      setStatus((s) => ({
        ...s,
        state: 'error',
        message:
          e instanceof SessionExpiredError
            ? SESSION_EXPIRED_MESSAGE
            : 'Sem ligação ao servidor. Os dados ficam guardados neste aparelho e sincronizam quando voltar a ligação.',
      }));
    } finally {
      busy.current = false;
      if (again.current) {
        again.current = false;
        setTimeout(() => void run(), 500);
      }
    }
  }, []);

  // Ao abrir, ao voltar à app, ao reganhar rede, e de minuto a minuto.
  useEffect(() => {
    void run();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void run();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    const iv = setInterval(onVisible, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
      clearInterval(iv);
    };
  }, [run]);

  // Envia alterações locais pouco depois de acontecerem.
  const currentHash = hashSnapshot(snapshot);
  useEffect(() => {
    if (currentHash === metaRef.current.hash) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void run(), 1200);
    return () => clearTimeout(timer.current);
  }, [currentHash, run]);

  return { status, syncNow: run };
}
