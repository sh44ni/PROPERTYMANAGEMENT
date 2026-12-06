'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch } from '@/lib/apiFetch';

interface UseApiResult<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useApi<T>(
  path: string | null,
  deps: unknown[] = [],
  load?: (path: string, signal: AbortSignal) => Promise<T>,
): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const fetchCount = useRef(0);

  const depsKey = JSON.stringify(deps);
  const activeKey = path ? `${path}::${depsKey}::${reloadCount}` : null;

  useEffect(() => {
    if (!path || !activeKey) return;
    let active = true;
    const id = ++fetchCount.current;
    const controller = new AbortController();

    const request = load ? load(path, controller.signal) : apiFetch<T>(path, { signal: controller.signal });
    request
      .then((res) => {
        if (active && id === fetchCount.current) {
          setData(res);
          setError(null);
        }
      })
      .catch((err: Error) => {
        if (active && id === fetchCount.current) {
          setError(err.message ?? 'Request failed');
        }
      })
      .finally(() => {
        if (active && id === fetchCount.current) {
          setSettledKey(activeKey);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [path, activeKey, load]);

  const refetch = useCallback(() => {
    setReloadCount((c) => c + 1);
  }, []);

  const isLoading = Boolean(activeKey && settledKey !== activeKey);

  return { data, isLoading, error, refetch };
}
