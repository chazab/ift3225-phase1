import { useCallback, useEffect, useState } from 'react';

// Factorise le pattern loading/error/reload répété dans MapView, LocationDetail
// et AccountPage. `asyncFn` doit être stable (useCallback côté appelant) —
// il est relancé à chaque fois que `deps` change, comme un useEffect normal.
export function useAsync(asyncFn, deps) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await asyncFn());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { load(); }, [load]);

  return { data, loading, error, reload: load };
}
