import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ROUNDS, ROUND_MS, TOTAL_MS } from '../game/types';
import type { RoundContext, RoundId } from '../game/types';
import { audio } from '../lib/audio';
import ReflexRound from '../rounds/ReflexRound';
import StroopRound from '../rounds/StroopRound';
import MemoryRound from '../rounds/MemoryRound';
import SpeedQuiz from '../rounds/SpeedQuiz';
import { ROUND_ICONS } from '../components/Icons';
import { clamp } from '../lib/score';
import { bridge } from '../toss/sdkAdapter';
import { rewardNeedsAd } from '../lib/reward';

interface Props {
  shield: boolean;
  onFinish: (scores: Record<RoundId, number>) => void;
  onRequestExit: () => void;
  onToast: (message: string) => void;
}

const ACCENTS: Record<RoundId, CSSProperties> = {
  reflex: {
    '--accent': '#2EE0A6',
    '--accent-soft': 'rgba(46,224,166,.14)',
    '--accent-line': 'rgba(46,224,166,.32)',
  } as CSSProperties,
  stroop: {
    '--accent': '#FFB020',
    '--accent-soft': 'rgba(255,176,32,.14)',
    '--accent-line': 'rgba(255,176,32,.32)',
  } as CSSProperties,
  memory: {
    '--accent': '#A08DFF',
    '--accent-soft': 'rgba(160,141,255,.14)',
    '--accent-line': 'rgba(160,141,255,.34)',
  } as CSSProperties,
  math: {
    '--accent': '#3EC9F7',
    '--accent-soft': 'rgba(62,201,247,.14)',
    '--accent-line': 'rgba(62,201,247,.32)',
  } as CSSProperties,
};

interface Fx {
  id: number;
  text: string;
  kind: 'good' | 'bad' | 'shield';
}

export default function PlayScreen({ shield, onFinish, onRequestExit, onToast }: Props) {
  const [countdown, setCountdown] = useState(3);
  const [started, setStarted] = useState(false);
  const [roundIndex, setRoundIndex] = useState(0);
  const [visibleIndex, setVisibleIndex] = useState<number | null>(null);
  const [banner, setBanner] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [liveScore, setLiveScore] = useState(0);
  const [shieldLeft, setShieldLeft] = useState(shield);
  const [fx, setFx] = useState<Fx | null>(null);

  const scoresRef = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const shieldRef = useRef(shield);
  const startRef = useRef(0);
  const rafRef = useRef(0);
  const finishedRef = useRef(false);
  const roundRef = useRef(0);
  const lastSecRef = useRef(-1);
  const segsRef = useRef<Array<HTMLSpanElement | null>>([]);
  const tickRef = useRef<() => void>(() => undefined);
  const startedRef = useRef(false);
  const fxIdRef = useRef(0);
  const fxTimer = useRef<number | null>(null);
  const bannerTimer = useRef<number | null>(null);

  const pushFx = useCallback((text: string, kind: 'good' | 'bad' | 'shield') => {
    if (kind === 'good') bridge.haptic('tap');
    else if (kind === 'bad') bridge.haptic('error');
    else bridge.haptic('success');
    fxIdRef.current += 1;
    setFx({ id: fxIdRef.current, text, kind });
    if (fxTimer.current) window.clearTimeout(fxTimer.current);
    fxTimer.current = window.setTimeout(() => setFx(null), 900);
  }, []);

  const updateBars = useCallback((elapsed: number) => {
    for (let i = 0; i < 4; i += 1) {
      const seg = segsRef.current[i];
      if (!seg) continue;
      const fill = seg.firstElementChild as HTMLElement | null;
      const p = clamp((elapsed - i * ROUND_MS) / ROUND_MS, 0, 1);
      if (fill) fill.style.transform = `scaleX(${p})`;
      seg.classList.toggle('is-past', p >= 1);
      seg.classList.toggle('is-now', p > 0 && p < 1);
    }
  }, []);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    cancelAnimationFrame(rafRef.current);
    const scores = scoresRef.current.map((v) => Math.round(clamp(v, 0, 100))) as [
      number,
      number,
      number,
      number,
    ];
    audio.sfx('finish');
    bridge.haptic('success');
    updateBars(TOTAL_MS);
    onFinish({
      reflex: scores[0],
      stroop: scores[1],
      memory: scores[2],
      math: scores[3],
    });
  }, [onFinish, updateBars]);

  const enterRound = useCallback(
    (index: number) => {
      const boundary = index * ROUND_MS;
      roundRef.current = index;
      setRoundIndex(index);
      setVisibleIndex(null);
      setBanner(index);
      updateBars(boundary);
      audio.sfx('stage');
      if (bannerTimer.current) window.clearTimeout(bannerTimer.current);
      bannerTimer.current = window.setTimeout(() => {
        setBanner(null);
        setVisibleIndex(index);
        startRef.current = performance.now() - boundary;
        rafRef.current = requestAnimationFrame(() => tickRef.current());
      }, 1050);
    },
    [updateBars],
  );

  const tick = useCallback(() => {
    const now = performance.now();
    const elapsed = now - startRef.current;
    if (elapsed >= TOTAL_MS) {
      updateBars(TOTAL_MS);
      finish();
      return;
    }
    updateBars(elapsed);
    const sec = Math.ceil((TOTAL_MS - elapsed) / 1000);
    if (sec !== lastSecRef.current) {
      lastSecRef.current = sec;
      setSecondsLeft(sec);
      if (sec <= 3 && sec > 0) audio.sfx('tick');
    }
    const idx = Math.min(3, Math.floor(elapsed / ROUND_MS));
    if (idx !== roundRef.current) {
      cancelAnimationFrame(rafRef.current);
      enterRound(idx);
      return;
    }
    rafRef.current = requestAnimationFrame(() => tickRef.current());
  }, [enterRound, finish, updateBars]);

  tickRef.current = tick;

  // 카운트다운
  useEffect(() => {
    if (started) return;
    audio.sfx('tap');
    if (countdown <= 0) {
      if (startedRef.current) return;
      startedRef.current = true;
      setStarted(true);
      startRef.current = performance.now();
      enterRound(0);
      audio.sfx('start');
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => c - 1), 640);
    return () => window.clearTimeout(id);
  }, [countdown, started, enterRound]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (bannerTimer.current) window.clearTimeout(bannerTimer.current);
      if (fxTimer.current) window.clearTimeout(fxTimer.current);
    };
  }, []);

  const makeCtx = useCallback(
    (index: number): RoundContext => ({
      add: (delta: number) => {
        scoresRef.current[index] = clamp(scoresRef.current[index] + delta, 0, 100);
        setLiveScore(Math.round(scoresRef.current.reduce((a, b) => a + b, 0)));
      },
      set: (value: number) => {
        scoresRef.current[index] = clamp(value, 0, 100);
        setLiveScore(Math.round(scoresRef.current.reduce((a, b) => a + b, 0)));
      },
      miss: () => {
        if (shieldRef.current) {
          shieldRef.current = false;
          setShieldLeft(false);
          audio.sfx('shield');
          pushFx('쉴드가 막았어요', 'shield');
          return true;
        }
        return false;
      },
      fx: pushFx,
    }),
    [pushFx],
  );

  const ctx = useMemo(() => makeCtx(roundIndex), [makeCtx, roundIndex]);
  const active = visibleIndex !== null ? ROUNDS[visibleIndex] : null;
  const accentStyle = active ? ACCENTS[active.id] : ACCENTS.reflex;

  return (
    <div className="screen play" style={accentStyle}>
      <div className="play-head">
        <div className="hud-row">
          <button
            type="button"
            className="icon-btn"
            aria-label="그만두기"
            onClick={onRequestExit}
            style={{ width: 34, height: 34, borderRadius: 11 }}
          >
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <div className="hud-stage">
            <span className="hud-index">STAGE {roundIndex + 1}</span>
            <span className="hud-name">{ROUNDS[roundIndex].name}</span>
          </div>
        </div>
        {/* 점수·타이머는 캡슐(··· | X) 아래 줄에 따로 놓아 겹치지 않게 한다 */}
        <div className="hud-meta">
          <span className="hud-meta-item">
            <span className="hud-meta-label">점수</span>
            <span className="hud-score mono">
              {liveScore}
              <small>점</small>
            </span>
          </span>
          <span className={`hud-timer ${secondsLeft <= 5 ? 'is-urgent' : ''}`}>
            <span className="hud-meta-label">남은 시간</span>
            <span className="hud-clock mono">{secondsLeft}</span>
            <small className="hud-unit">초</small>
          </span>
        </div>
        <div className="timer-track" aria-hidden>
          {ROUNDS.map((r, i) => (
            <span
              key={r.id}
              className={`timer-seg ${i < roundIndex ? 'is-past' : ''}`}
              ref={(el) => {
                segsRef.current[i] = el;
              }}
              style={
                {
                  '--seg-accent':
                    r.id === 'reflex'
                      ? '#2EE0A6'
                      : r.id === 'stroop'
                        ? '#FFB020'
                        : r.id === 'memory'
                          ? '#A08DFF'
                          : '#3EC9F7',
                } as CSSProperties
              }
            >
              <i />
            </span>
          ))}
        </div>
      </div>

      <div className="arena">
        {active && (
          <div className="round">
            <div className="round-prompt" style={{ paddingTop: 4 }}>
              {active.id === 'reflex' && (
                <>
                  초록불이 켜지면 탭, <b>가짜 신호</b>는 참으세요
                </>
              )}
              {active.id === 'stroop' && (
                <>
                  글자가 말하는 색이 아니라 <b>보이는 색</b>을 고르세요
                </>
              )}
              {active.id === 'memory' && (
                <>
                  타일이 반짝인 <b>순서</b>를 그대로 누르세요
                </>
              )}
              {active.id === 'math' && (
                <>
                  15초 동안 <b>최대한 많은</b> 계산을 맞히세요
                </>
              )}
            </div>
            {active.id === 'reflex' && <ReflexRound ctx={ctx} />}
            {active.id === 'stroop' && <StroopRound ctx={ctx} />}
            {active.id === 'memory' && <MemoryRound ctx={ctx} />}
            {active.id === 'math' && (
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <SpeedQuiz mode="math" onPoint={ctx.add} onMiss={ctx.miss} fx={ctx.fx} />
              </div>
            )}
            <div className="round-foot">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="chip" style={{ padding: '5px 10px', fontSize: 11 }}>
                  <span
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 99,
                      background: shieldLeft ? 'var(--mint)' : 'rgba(255,255,255,.25)',
                      boxShadow: shieldLeft ? '0 0 8px var(--mint)' : 'none',
                    }}
                  />
                  쉴드 {shieldLeft ? '1' : '0'}
                </span>
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => {
                    if (!shieldLeft)
                      onToast(
                        rewardNeedsAd()
                          ? '쉴드는 홈에서 광고를 보고 준비할 수 있어요'
                          : '쉴드는 홈에서 준비할 수 있어요',
                      );
                  }}
                >
                  {active.tag}
                </button>
              </div>
            </div>
          </div>
        )}

        {fx && (
          <div key={fx.id} className={`float-score ${fx.kind === 'good' ? 'good' : fx.kind === 'bad' ? 'bad' : 'shield'}`}
            style={fx.kind === 'shield' ? { color: 'var(--mint)' } : undefined}
          >
            {fx.text}
          </div>
        )}

        {banner !== null && (
          <div className="stage-banner" style={ACCENTS[ROUNDS[banner].id]}>
            <div className="stage-banner-card">
              <div className="stage-banner-icon">
                {(() => {
                  const Icon = ROUND_ICONS[ROUNDS[banner].id];
                  return <Icon />;
                })()}
              </div>
              <div className="stage-banner-kicker">STAGE {banner + 1} / 4</div>
              <div className="stage-banner-title">{ROUNDS[banner].name}</div>
              <div className="stage-banner-desc">{ROUNDS[banner].tag}</div>
            </div>
          </div>
        )}

        {!started && (
          <div className="countdown">
            <div className="cd-num" key={countdown}>
              {countdown > 0 ? countdown : 'GO'}
            </div>
            <div className="cd-hint">
              60초 동안 4개의 스테이지가 이어져요.
              <br />
              준비되면 바로 시작합니다.
            </div>
            <div className="cd-list">
              {ROUNDS.map((r) => (
                <span className="cd-pill" key={r.id}>
                  {r.stage}. {r.name}
                </span>
              ))}
            </div>
            <div className="cd-tip">
              {shieldLeft ? '쉴드 1개 준비됨 · 실수 1회를 막아줘요' : '쉴드 없이 도전해요 · 실수는 바로 감점'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
