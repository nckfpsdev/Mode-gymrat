import { useEffect, useMemo, useState } from 'react';
import type { Food } from '@/domain/schemas';
import { useSnapshot } from '@/state/store';

type TacoFile = { source: Record<string, string | number>; foods: Omit<Food, 'source' | 'verification' | 'portions'>[] };
let cache: Food[] | null = null;
let sourceMeta: TacoFile['source'] | null = null;

export async function loadTaco(): Promise<Food[]> {
  if (cache) return cache;
  const mod = (await import('@/data/foods/taco.json')) as unknown as { default: TacoFile };
  sourceMeta = mod.default.source;
  cache = mod.default.foods.map((f) => ({ ...f, portions: [], source: 'taco', verification: 'reference_table', sourceNote: 'TACO 4ª ed. (NEPA/UNICAMP, 2011)' }) as Food);
  return cache;
}

export function tacoSource() {
  return sourceMeta;
}

/** All foods: user foods/recipes override, then TACO. */
export function useFoods(): { foods: Food[]; loading: boolean; byId: Map<string, Food> } {
  const s = useSnapshot();
  const [taco, setTaco] = useState<Food[] | null>(cache);
  useEffect(() => {
    if (!taco) loadTaco().then(setTaco);
  }, [taco]);
  return useMemo(() => {
    const foods = [...s.foods, ...(taco ?? [])];
    return { foods, loading: !taco, byId: new Map(foods.map((f) => [f.id, f])) };
  }, [s.foods, taco]);
}

export const norm = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Token search, accent-insensitive; frequent and favourite foods rank first. */
export function searchFoods(foods: Food[], q: string, freq: Map<string, number>, limit = 60): Food[] {
  const tokens = norm(q).split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) {
    return [...foods].filter((f) => freq.has(f.id) || f.favorite).sort((a, b) => (freq.get(b.id) ?? 0) - (freq.get(a.id) ?? 0)).slice(0, limit);
  }
  const scored: { f: Food; s: number }[] = [];
  for (const f of foods) {
    const n = norm(`${f.name} ${f.brand ?? ''}`);
    if (!tokens.every((t) => n.includes(t))) continue;
    let s = 0;
    if (n.startsWith(tokens[0])) s += 10;
    s += Math.min(20, (freq.get(f.id) ?? 0) * 2);
    if (f.favorite) s += 8;
    if (f.source !== 'taco') s += 3;
    s -= n.length / 40;
    scored.push({ f, s });
  }
  return scored.sort((a, b) => b.s - a.s).slice(0, limit).map((x) => x.f);
}
