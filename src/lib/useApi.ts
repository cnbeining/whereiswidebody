import { useEffect, useState } from 'react';

export function useApi<K, T>(load: (key: K, signal: AbortSignal) => Promise<T>, key: K | null) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: K; attempt: number; data?: T; error?: string }>();
  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    load(key, controller.signal).then(data => {
      if (!controller.signal.aborted) setResult({ key, attempt, data });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({ key, attempt, error: error instanceof Error ? error.message : 'Unable to load data.' });
    });
    return () => controller.abort();
  }, [key, attempt, load]);
  const current = result?.key === key && result.attempt === attempt ? result : undefined;
  return { data: current?.data, error: current?.error, retry: () => setAttempt(n => n + 1) };
}
