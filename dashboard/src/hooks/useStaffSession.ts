import { useCallback, useEffect, useState } from 'react';
import { currentUser, logout as apiLogout, session, type Connection } from '../api/client';
import type { User } from '../types/contract';

/**
 * Staff session against the real backend. In fixture mode there is no login: `required` is false.
 * `ready` turns true once we know whether a stored token is still valid.
 */
export function useStaffSession(connection: Connection | null) {
  const required = connection?.mode === 'api';
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const ready = !!connection && (!required || checked);

  useEffect(() => {
    if (!required) return;
    let cancelled = false;
    currentUser()
      .then((u) => !cancelled && setUser(u))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setChecked(true));
    return () => {
      cancelled = true;
    };
  }, [required]);

  // Token expired or revoked elsewhere (e.g. password change): back to the login screen.
  useEffect(() => {
    session.onUnauthorized = () => {
      session.set(null);
      setUser(null);
    };
    return () => {
      session.onUnauthorized = null;
    };
  }, []);

  const logout = useCallback(async () => {
    await apiLogout().catch(() => undefined);
    setUser(null);
  }, []);

  return { required, ready, user, setUser, logout };
}
