import { useCallback, useEffect, useState } from 'react';

type State<T> = { data: T | null; error: Error | null; loading: boolean };

/**
 * Minimal data loader for screens: runs `load` on mount (and when `deps` change),
 * exposes `reload` for pull-to-refresh / retry buttons.
 */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: true });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      setState({ data: await run(), error: null, loading: false });
    } catch (e) {
      setState({ data: null, error: e instanceof Error ? e : new Error(String(e)), loading: false });
    }
  }, [run]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { ...state, reload };
}
