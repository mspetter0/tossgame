import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../lib/audio';
import SpeedQuiz from '../rounds/SpeedQuiz';

interface Props {
  onFinish: (points: number) => void;
}

const BONUS_MS = 15_000;
const BONUS_CAP = 60;

export default function BonusScreen({ onFinish }: Props) {
  const [left, setLeft] = useState(BONUS_MS);
  const [tally, setTally] = useState(0);
  const [fx, setFx] = useState<{ id: number; text: string; kind: string } | null>(null);
  const startRef = useRef(0);
  const rafRef = useRef(0);
  const doneRef = useRef(false);
  const tallyRef = useRef(0);
  const fxId = useRef(0);
  const fxTimer = useRef<number | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  const pushFx = useCallback((text: string, kind: 'good' | 'bad' | 'shield') => {
    fxId.current += 1;
    setFx({ id: fxId.current, text, kind });
    if (fxTimer.current) window.clearTimeout(fxTimer.current);
    fxTimer.current = window.setTimeout(() => setFx(null), 850);
  }, []);

  const addPoint = useCallback((points: number) => {
    // 보너스는 최대 60점까지만 반영한다 (총점 460점 만점)
    tallyRef.current = Math.max(0, Math.min(BONUS_CAP, tallyRef.current + points));
    setTally(Math.round(tallyRef.current));
  }, []);

  useEffect(() => {
    startRef.current = performance.now();
    const loop = () => {
      const elapsed = performance.now() - startRef.current;
      const remain = Math.max(0, BONUS_MS - elapsed);
      setLeft(remain);
      if (barRef.current) barRef.current.style.transform = `scaleX(${1 - remain / BONUS_MS})`;
      if (remain <= 0) {
        if (doneRef.current) return;
        doneRef.current = true;
        audio.sfx('finish');
        onFinish(Math.round(tallyRef.current));
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafRef.current);
      if (fxTimer.current) window.clearTimeout(fxTimer.current);
    };
  }, [onFinish]);

  const seconds = Math.ceil(left / 1000);

  const finishNow = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    cancelAnimationFrame(rafRef.current);
    audio.sfx('finish');
    onFinish(Math.round(tallyRef.current));
  };

  return (
    <div className="screen bonus">
      <div className="bonus-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="bonus-kicker">BONUS TIME</span>
          <button
            type="button"
            className="icon-btn"
            onClick={finishNow}
            aria-label="보너스 종료"
            style={{ width: 32, height: 32, borderRadius: 10, marginLeft: 'auto' }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
          <div>
            <div className="bonus-title">15초 보너스 타임</div>
            <div className="bonus-sub">정답마다 점수가 더해져요 · 최대 +60점</div>
          </div>
          <div className="bonus-tally mono">+{tally}</div>
        </div>
      </div>

      <div
        style={{
          height: 6,
          borderRadius: 999,
          background: 'rgba(255,255,255,.09)',
          marginTop: 12,
          overflow: 'hidden',
        }}
      >
        <div
          ref={barRef}
          style={{
            height: '100%',
            width: '100%',
            transformOrigin: 'left center',
            transform: 'scaleX(0)',
            background: 'linear-gradient(90deg, #2EE0A6, #7CFFC9)',
            boxShadow: '0 0 12px rgba(46,224,166,.6)',
          }}
        />
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 6,
          fontSize: 11.5,
          fontWeight: 600,
          color: 'var(--ink-3)',
        }}
      >
        <span>연속 정답일수록 점수가 커져요</span>
        <span className="mono" style={{ color: seconds <= 5 ? 'var(--rose)' : 'var(--ink-2)' }}>
          {seconds}초
        </span>
      </div>

      <div className="arena" style={{ marginTop: 6 }}>
        <div className="round" style={{ position: 'relative' }}>
          <SpeedQuiz mode="mixed" onPoint={addPoint} onMiss={() => false} fx={pushFx} />
          {fx && (
            <div key={fx.id} className={`float-score ${fx.kind === 'good' ? 'good' : 'bad'}`}>
              {fx.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
