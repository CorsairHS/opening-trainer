import { useEffect, useState } from 'react';
import { fetchExplorer, type ExplorerResult } from './explorer';
import { engine, type Analysis } from './engine';
import type { Settings } from './settings';

/** Explorer data for `fen`; pass null to skip fetching. */
export function useExplorer(fen: string | null, settings: Settings) {
  const [state, setState] = useState<{ fen: string; result: ExplorerResult | null; error: string | null }>({
    fen: '',
    result: null,
    error: null,
  });
  useEffect(() => {
    if (!fen) return;
    let alive = true;
    fetchExplorer(fen, settings)
      .then((result) => alive && setState({ fen, result, error: null }))
      .catch((e: Error) => alive && setState({ fen, result: null, error: e.message }));
    return () => {
      alive = false;
    };
  }, [fen, settings.source, settings.ratings.join(), settings.speeds.join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = state.fen === fen;
  return { result: fresh ? state.result : null, error: fresh ? state.error : null, loading: !!fen && !fresh };
}

export function useAnalysis(fen: string, depth: number, enabled = true) {
  const [state, setState] = useState<{ fen: string; a: Analysis } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const t = setTimeout(() => {
      engine.analyze(fen, depth).then((a) => alive && setState({ fen, a }));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [fen, depth, enabled]);
  return state?.fen === fen ? state.a : null;
}
