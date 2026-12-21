import { useCallback, useEffect, useState } from 'react';
import { loadTopSites, type TopSitesResult } from '../services/topSites';

export interface TopSitesState extends TopSitesResult {
  loading: boolean;
  retry: () => void;
}

/** 按需加载浏览器常访站点；仅在切换到「最近使用的」来源时请求。 */
export function useTopSites(enabled: boolean): TopSitesState {
  const [result, setResult] = useState<TopSitesResult>({ shortcuts: [], available: false });
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);

  const retry = useCallback(() => setVersion((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    void loadTopSites().then((next) => {
      if (!cancelled) {
        setResult(next);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, version]);

  return { ...result, loading, retry };
}
