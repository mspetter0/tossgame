import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import HomeScreen from './screens/HomeScreen';
import PlayScreen from './screens/PlayScreen';
import ResultScreen from './screens/ResultScreen';
import BonusScreen from './screens/BonusScreen';
import LeaderboardSheet from './components/LeaderboardSheet';
import ShareSheet from './components/ShareSheet';
import { AdSimulation, ExitDialog } from './components/Dialogs';
import { applyRun, useProfile } from './lib/profile';
import { bridge } from './toss/sdkAdapter';
import { audio } from './lib/audio';
import { ROUNDS } from './game/types';
import type { RoundId, RunResult } from './game/types';
import { dailyBots, gradeOf, myRank, percentileTop, rankWithMe, todayKey } from './lib/score';
import { rewardIsFree } from './lib/reward';
import { renderShareCard, shareMessage } from './lib/shareCard';

type ScreenName = 'home' | 'play' | 'result' | 'bonus';

export default function App() {
  const { profile, update, runnerTag } = useProfile();
  const [screen, setScreen] = useState<ScreenName>('home');
  const [run, setRun] = useState<RunResult | null>(null);
  const [sheet, setSheet] = useState<'leaderboard' | 'share' | null>(null);
  const [shareImg, setShareImg] = useState<string | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [ad, setAd] = useState<'shield' | 'bonus' | null>(null);
  const [bonusUsed, setBonusUsed] = useState(false);
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null);

  const profileRef = useRef(profile);
  const runRef = useRef(run);
  const prevBestRef = useRef(0);
  const prevTodayRef = useRef(0);
  const adResolve = useRef<((ok: boolean) => void) | null>(null);
  const toastTimer = useRef<number | null>(null);
  const toastId = useRef(0);

  profileRef.current = profile;
  runRef.current = run;

  const showToast = useCallback((msg: string) => {
    toastId.current += 1;
    setToast({ id: toastId.current, msg });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const key = todayKey();
  const todayScore = Math.max(profile?.todayBest[key] ?? 0, run ? run.total : 0);
  const rows = useMemo(() => rankWithMe(dailyBots(key), todayScore, runnerTag), [key, todayScore, runnerTag]);
  const myRankNo = myRank(rows);

  /* ---------------- 사운드 ---------------- */

  useEffect(() => {
    if (!profile) return;
    audio.setEnabled(profile.sound);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.sound]);

  useEffect(() => {
    if (!profile) return;
    audio.setMood(screen === 'play' || screen === 'bonus' ? 'play' : screen === 'result' ? 'result' : 'home');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, profile?.sound]);

  useEffect(() => {
    bridge.lockOrientation();
    bridge.ads.preload();
  }, []);

  useEffect(() => {
    const onFirst = () => {
      audio.unlock();
      if (profileRef.current?.sound) audio.startMusic();
    };
    window.addEventListener('pointerdown', onFirst, { once: true });
    return () => window.removeEventListener('pointerdown', onFirst);
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') audio.suspend();
      else if (profileRef.current?.sound) audio.resume();
    };
    const onHide = () => audio.suspend();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);

  /* ---------------- 뒤로가기 / 종료 ---------------- */

  useEffect(() => {
    return bridge.onBack(() => {
      if (screen === 'play') {
        setExitOpen(true);
        return;
      }
      if (screen === 'bonus') {
        showToast('보너스 타임은 X 버튼으로 끝낼 수 있어요');
        return;
      }
      if (screen === 'result') {
        setScreen('home');
        return;
      }
      if (sheet) {
        setSheet(null);
        return;
      }
      void bridge.close();
    });
  }, [screen, sheet, showToast]);

  /* ---------------- 리워드 광고 ---------------- */

  const requestRewarded = useCallback(
    async (kind: 'shield' | 'bonus'): Promise<boolean> => {
      audio.sfx('tap');
      if (bridge.ads.supported) {
        bridge.ads.preload();
        const ok = await bridge.ads.show();
        if (!ok) showToast('광고를 끝까지 봐야 보상을 받을 수 있어요');
        return ok;
      }
      if (bridge.isToss) {
        showToast('지금은 광고를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.');
        return false;
      }
      // 설치형 앱(MSIX·PWA)에는 광고 지면이 없다 — 미리보기 시뮬레이션 없이 바로 지급
      if (rewardIsFree()) return true;
      setAd(kind);
      return new Promise<boolean>((resolve) => {
        adResolve.current = resolve;
      });
    },
    [showToast],
  );

  const closeAd = useCallback((ok: boolean) => {
    setAd(null);
    const resolve = adResolve.current;
    adResolve.current = null;
    resolve?.(ok);
  }, []);

  const handleShield = useCallback(async () => {
    const now = profileRef.current;
    if (!now) return;
    if (now.shieldDate === todayKey()) {
      showToast('오늘 쉴드는 이미 준비돼 있어요');
      return;
    }
    const ok = await requestRewarded('shield');
    if (!ok) return;
    update((p) => ({ ...p, shieldDate: todayKey() }));
    audio.sfx('coin');
    showToast('실수 방어 쉴드를 받았어요');
  }, [requestRewarded, showToast, update]);

  /* ---------------- 게임 흐름 ---------------- */

  const startRun = useCallback(() => {
    audio.unlock();
    audio.sfx('start');
    setExitOpen(false);
    setScreen('play');
  }, []);

  const finishRun = useCallback(
    (scores: Record<RoundId, number>) => {
      const current = profileRef.current;
      if (!current) return;
      const rounds = ROUNDS.map((r) => ({
        id: r.id,
        stage: r.stage,
        name: r.name,
        score: Math.round(scores[r.id] ?? 0),
      }));
      const base = rounds.reduce((sum, r) => sum + r.score, 0);
      prevBestRef.current = current.best;
      prevTodayRef.current = current.todayBest[todayKey()] ?? 0;
      const { next } = applyRun(current, base);
      const grade = gradeOf(base);
      const result: RunResult = {
        baseScore: base,
        bonus: 0,
        total: base,
        rounds,
        grade: grade.label,
        gradeTitle: grade.title,
        percentile: percentileTop(base),
        isNewBest: base > prevBestRef.current,
        isTodayBest: base > prevTodayRef.current,
        streak: next.streak,
        playedAt: Date.now(),
      };
      update(() => ({ ...next, shieldDate: null }));
      setRun(result);
      setBonusUsed(false);
      setScreen('result');
      setSheet(null);
      void bridge.leaderboard.submit(base);
      bridge.ads.preload();
    },
    [update],
  );

  const startBonus = useCallback(async () => {
    if (!runRef.current) return;
    const ok = await requestRewarded('bonus');
    if (!ok) return;
    setBonusUsed(true);
    update((p) => ({ ...p, bonusDate: todayKey() }));
    setScreen('bonus');
  }, [requestRewarded, update]);

  const finishBonus = useCallback(
    (points: number) => {
      const current = runRef.current;
      if (!current) return;
      const gained = Math.max(0, Math.min(60, Math.round(points)));
      const total = current.baseScore + gained;
      const grade = gradeOf(total);
      const nextResult: RunResult = {
        ...current,
        bonus: gained,
        total,
        grade: grade.label,
        gradeTitle: grade.title,
        percentile: percentileTop(total),
        isNewBest: total > prevBestRef.current,
        isTodayBest: total > prevTodayRef.current,
      };
      setRun(nextResult);
      update((p) => {
        const tk = todayKey();
        return {
          ...p,
          best: Math.max(p.best, total),
          todayBest: { ...p.todayBest, [tk]: Math.max(p.todayBest[tk] ?? 0, total) },
        };
      });
      void bridge.leaderboard.submit(total);
      setScreen('result');
      showToast(`보너스 +${gained}점을 얻었어요!`);
    },
    [showToast, update],
  );

  const toggleSound = useCallback(() => {
    audio.unlock();
    const next = !(profileRef.current?.sound ?? true);
    update((p) => ({ ...p, sound: next }));
    audio.setEnabled(next);
    if (next) {
      audio.startMusic();
      audio.sfx('tap');
    }
  }, [update]);

  const openShare = useCallback(() => {
    const current = runRef.current;
    if (!current) return;
    setSheet('share');
    setShareImg(null);
    setShareLoading(true);
    renderShareCard(current, runnerTag)
      .then((url) => setShareImg(url))
      .catch(() => showToast('공유 카드를 만들지 못했어요'))
      .finally(() => setShareLoading(false));
  }, [runnerTag, showToast]);

  const saveShareImage = useCallback(() => {
    if (!shareImg) return;
    try {
      const a = document.createElement('a');
      a.href = shareImg;
      a.download = `brain-pulse-60-${todayKey()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('이미지를 저장했어요');
    } catch {
      showToast('이 환경에서는 저장이 막혀 있어요');
    }
  }, [shareImg, showToast]);

  const systemShare = useCallback(async () => {
    const current = runRef.current;
    if (!current) return;
    const result = await bridge.share(shareMessage(current));
    if (result === 'copied') showToast('공유 문구를 복사했어요');
    if (result === 'failed') showToast('공유를 열 수 없어요');
  }, [showToast]);

  const openLeaderboard = useCallback(async () => {
    setSheet('leaderboard');
    audio.sfx('tap');
  }, []);

  const openTossLeaderboard = useCallback(async () => {
    if (!bridge.leaderboard.supported) {
      showToast('토스 게임센터 리더보드는 앱인토스에서 열 수 있어요');
      return;
    }
    await bridge.leaderboard.open();
  }, [showToast]);

  /* ---------------- 렌더 ---------------- */

  if (!profile) {
    return (
      <div className="app">
        <div className="screen" style={{ alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <div className="brand-mark" style={{ width: 44, height: 44, borderRadius: 15 }} />
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.6 }}>브레인 펄스 60</div>
            <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--ink-3)' }}>두뇌를 깨우는 중…</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {screen === 'home' && (
        <HomeScreen
          profile={profile}
          runnerTag={runnerTag}
          onStart={startRun}
          onShield={handleShield}
          onLeaderboard={openLeaderboard}
          onToggleSound={toggleSound}
        />
      )}

      {screen === 'play' && (
        <PlayScreen
          shield={profile.shieldDate === key}
          onFinish={finishRun}
          onRequestExit={() => setExitOpen(true)}
          onToast={showToast}
        />
      )}

      {screen === 'result' && run && (
        <ResultScreen
          result={run}
          bonusAvailable={!bonusUsed}
          leaderRows={rows}
          myRankNo={myRankNo}
          onBonus={startBonus}
          onRetry={startRun}
          onHome={() => setScreen('home')}
          onShare={openShare}
          onLeaderboard={openLeaderboard}
        />
      )}

      {screen === 'bonus' && <BonusScreen onFinish={finishBonus} />}

      {sheet === 'leaderboard' && (
        <LeaderboardSheet
          rows={rows}
          myRank={myRankNo}
          onClose={() => setSheet(null)}
          onOpenToss={openTossLeaderboard}
          tossAvailable={bridge.leaderboard.supported}
        />
      )}

      {sheet === 'share' && (
        <ShareSheet
          image={shareImg}
          loading={shareLoading}
          onClose={() => setSheet(null)}
          onSave={saveShareImage}
          onSystemShare={systemShare}
        />
      )}

      {exitOpen && (
        <ExitDialog
          title="잠깐, 그만둘까요?"
          message="지금 나가면 이번 판 기록은 저장되지 않아요. 60초면 다시 도전할 수 있어요."
          confirmLabel="나가기"
          onCancel={() => setExitOpen(false)}
          onConfirm={() => {
            setExitOpen(false);
            setScreen('home');
            audio.setMood('home');
          }}
        />
      )}

      {ad && (
        <AdSimulation
          reward={ad}
          onDone={() => closeAd(true)}
          onCancel={() => closeAd(false)}
        />
      )}

      {toast && (
        <div className="toast" key={toast.id}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
