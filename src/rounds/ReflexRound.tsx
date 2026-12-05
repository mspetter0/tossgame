import { useEffect, useRef, useState } from 'react';
import { audio } from '../lib/audio';
import type { RoundContext } from '../game/types';

type Phase = 'wait' | 'go' | 'trap' | 'lock' | 'result';

interface Props {
  ctx: RoundContext;
}

export default function ReflexRound({ ctx }: Props) {
  const [phase, setPhase] = useState<Phase>('wait');
  const [last, setLast] = useState<{ ms: number; points: number } | null>(null);
  const phaseRef = useRef<Phase>('wait');
  const signalAt = useRef(0);
  const timers = useRef<number[]>([]);
  const sum = useRef(0);
  const trials = useRef(0);
  const penalty = useRef(0);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };
  const schedule = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const go = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const report = () => {
    const avg = trials.current > 0 ? sum.current / trials.current : 0;
    ctxRef.current.set(Math.max(0, avg - penalty.current));
  };

  const beginTrial = () => {
    clearTimers();
    go('wait');
    const delay = 820 + Math.random() * 1450;
    const isTrap = Math.random() < 0.24;
    schedule(() => {
      if (isTrap) {
        signalAt.current = performance.now();
        go('trap');
        schedule(() => beginTrial(), 620);
      } else {
        signalAt.current = performance.now();
        go('go');
        audio.sfx('tick');
      }
    }, delay);
  };

  useEffect(() => {
    beginTrial();
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePress = () => {
    const now = performance.now();
    if (phaseRef.current === 'go') {
      const ms = Math.round(now - signalAt.current);
      const points = ms <= 180 ? 100 : Math.max(15, Math.round(100 - (ms - 180) * 0.16));
      sum.current += points;
      trials.current += 1;
      report();
      setLast({ ms, points });
      go('result');
      ctxRef.current.fx(`+${points}`, 'good');
      audio.sfx('correct', 3);
      clearTimers();
      schedule(() => beginTrial(), 460);
      return;
    }

    if (phaseRef.current === 'wait' || phaseRef.current === 'trap' || phaseRef.current === 'result') {
      const shielded = ctxRef.current.miss();
      if (!shielded) {
        penalty.current += 8;
        report();
        ctxRef.current.fx('성급했어요 −8', 'bad');
      }
      audio.sfx('wrong');
      go('lock');
      clearTimers();
      schedule(() => beginTrial(), 760);
    }
  };

  const label =
    phase === 'go'
      ? '지금!'
      : phase === 'trap'
        ? '함정!'
        : phase === 'result' && last
          ? `${last.ms}ms`
          : phase === 'lock'
            ? '너무 성급!'
            : '준비...';

  const sub =
    phase === 'go'
      ? '지금 탭하세요'
      : phase === 'trap'
        ? '가짜 신호예요. 참으세요'
        : phase === 'result' && last
          ? `${last.points}점 · 다음 신호를 기다리세요`
          : phase === 'lock'
            ? '잠깐 쉬고 다시 시작해요'
            : '초록불이 켜지는 순간 탭!';

  return (
    <div className="round-body">
      <div
        className={`reflex-arena ${phase === 'go' ? 'is-go' : ''} ${
          phase === 'trap' ? 'is-trap' : ''
        } ${phase === 'lock' ? 'is-miss' : ''}`}
        onPointerDown={handlePress}
        role="button"
        tabIndex={-1}
        aria-label="반응 영역. 초록불이 켜지면 탭하세요."
      >
        <div className="reflex-last">
          {trials.current > 0 ? `평균 ${Math.round(sum.current / Math.max(1, trials.current))}점 · ${trials.current}회` : ' '}
        </div>
        <div className="reflex-pad">
          <span className="reflex-label">{label}</span>
        </div>
        <div className="reflex-sub">{sub}</div>
      </div>
    </div>
  );
}
