import { useCallback, useEffect, useRef, useState } from 'react';
import { bridge } from '../toss/sdkAdapter';
import { dayDiff, todayKey } from './score';
import type { RunResult } from '../game/types';

export interface Profile {
  best: number;
  todayBest: Record<string, number>;
  streak: number;
  lastPlayed: string | null;
  plays: number;
  sound: boolean;
  /** 쉴드를 얻은 날짜 (그날 한 판에만 유효) */
  shieldDate: string | null;
  /** 오늘 보너스 타임을 쓴 날짜 */
  bonusDate: string | null;
}

const PROFILE_KEY = 'brainpulse60:profile:v1';

export const DEFAULT_PROFILE: Profile = {
  best: 0,
  todayBest: {},
  streak: 0,
  lastPlayed: null,
  plays: 0,
  sound: true,
  shieldDate: null,
  bonusDate: null,
};

function sanitize(raw: unknown): Profile {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PROFILE };
  const p = raw as Partial<Profile>;
  const todayBest: Record<string, number> = {};
  if (p.todayBest && typeof p.todayBest === 'object') {
    for (const [k, v] of Object.entries(p.todayBest)) {
      if (typeof v === 'number' && Number.isFinite(v)) todayBest[k] = v;
    }
    const keys = Object.keys(todayBest).sort();
    while (keys.length > 14) {
      const drop = keys.shift();
      if (drop) delete todayBest[drop];
    }
  }
  return {
    best: typeof p.best === 'number' && p.best >= 0 ? Math.round(p.best) : 0,
    todayBest,
    streak: typeof p.streak === 'number' && p.streak >= 0 ? Math.round(p.streak) : 0,
    lastPlayed: typeof p.lastPlayed === 'string' ? p.lastPlayed : null,
    plays: typeof p.plays === 'number' && p.plays >= 0 ? Math.round(p.plays) : 0,
    sound: typeof p.sound === 'boolean' ? p.sound : true,
    shieldDate: typeof p.shieldDate === 'string' ? p.shieldDate : null,
    bonusDate: typeof p.bonusDate === 'string' ? p.bonusDate : null,
  };
}

export interface FinishSummary {
  result: RunResult;
  profile: Profile;
}

/**
 * 판이 끝났을 때 프로필을 갱신한다.
 * - 오늘 최고 / 역대 최고
 * - 연속 도전(어제 했으면 +1, 오늘이 처음이면 1)
 */
export function applyRun(profile: Profile, baseTotal: number): { next: Profile; result: Omit<RunResult, 'rounds' | 'grade' | 'gradeTitle' | 'percentile' | 'bonus' | 'total'> } {
  const key = todayKey();
  const prevToday = profile.todayBest[key] ?? 0;
  const isTodayBest = baseTotal > prevToday;
  const isNewBest = baseTotal > profile.best;

  let streak = profile.streak;
  if (profile.lastPlayed !== key) {
    streak = profile.lastPlayed && dayDiff(profile.lastPlayed, key) === 1 ? profile.streak + 1 : 1;
  } else {
    streak = Math.max(1, profile.streak);
  }

  const todayBest = { ...profile.todayBest };
  if (isTodayBest) todayBest[key] = baseTotal;
  const sortedKeys = Object.keys(todayBest).sort();
  while (sortedKeys.length > 14) {
    const drop = sortedKeys.shift();
    if (drop) delete todayBest[drop];
  }

  const next: Profile = {
    ...profile,
    best: Math.max(profile.best, baseTotal),
    todayBest,
    streak,
    lastPlayed: key,
    plays: profile.plays + 1,
  };

  return {
    next,
    result: {
      baseScore: baseTotal,
      isNewBest,
      isTodayBest,
      streak,
      playedAt: Date.now(),
    },
  };
}

export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [runnerTag, setRunnerTag] = useState('GUEST');
  const saveTimer = useRef<number | null>(null);
  const latest = useRef<Profile | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      await bridge.ready;
      if (!alive) return;
      setRunnerTag(bridge.runnerTag);
      const raw = await bridge.store.get(PROFILE_KEY);
      let parsed: Profile = { ...DEFAULT_PROFILE };
      if (raw) {
        try {
          parsed = sanitize(JSON.parse(raw));
        } catch {
          parsed = { ...DEFAULT_PROFILE };
        }
      }
      latest.current = parsed;
      setProfile(parsed);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const persist = useCallback((next: Profile) => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void bridge.store.set(PROFILE_KEY, JSON.stringify(next));
    }, 220);
  }, []);

  const update = useCallback(
    (fn: (prev: Profile) => Profile) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const next = fn(prev);
        latest.current = next;
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const reset = useCallback(() => {
    const fresh = { ...DEFAULT_PROFILE };
    latest.current = fresh;
    setProfile(fresh);
    persist(fresh);
  }, [persist]);

  useEffect(
    () => () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      if (latest.current) void bridge.store.set(PROFILE_KEY, JSON.stringify(latest.current));
    },
    [],
  );

  return { profile, update, reset, runnerTag };
}
