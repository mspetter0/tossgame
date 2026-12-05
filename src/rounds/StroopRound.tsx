import { useEffect, useRef, useState } from 'react';
import { audio } from '../lib/audio';
import type { RoundContext } from '../game/types';
import { makeColorQuestion } from '../game/questions';
import type { ColorQuestion } from '../game/questions';

interface Props {
  ctx: RoundContext;
}

export default function StroopRound({ ctx }: Props) {
  const [question, setQuestion] = useState<ColorQuestion>(() => makeColorQuestion());
  const [picked, setPicked] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [count, setCount] = useState(0);
  const [correct, setCorrect] = useState(0);
  const lockedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const next = (delay: number) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setQuestion(makeColorQuestion());
      setPicked(null);
      lockedRef.current = false;
    }, delay);
  };

  const answer = (name: string) => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setPicked(name);
    setCount((c) => c + 1);
    if (name === question.answer) {
      const points = 5 + Math.min(streak, 4);
      ctxRef.current.add(points);
      ctxRef.current.fx(`+${points}`, 'good');
      setStreak((s) => s + 1);
      setCorrect((c) => c + 1);
      audio.sfx('correct', Math.min(streak, 4));
      next(170);
    } else {
      const shielded = ctxRef.current.miss();
      if (!shielded) {
        ctxRef.current.add(-5);
        ctxRef.current.fx('−5', 'bad');
      }
      setStreak(0);
      audio.sfx('wrong');
      next(430);
    }
  };

  return (
    <div className="round-body">
      <div style={{ position: 'relative', width: '100%', display: 'grid', placeItems: 'center' }}>
        {streak >= 2 && (
          <div className="combo-badge" style={{ position: 'absolute', top: 0, right: 2 }}>
            연속 {streak}
          </div>
        )}
        <div
          className="stroop-word"
          style={{ color: question.ink.hex }}
          key={question.word + question.ink.name + count}
        >
          {question.word}
        </div>
      </div>

      <div className="option-grid">
        {question.options.map((option) => {
          const state =
            picked === null
              ? ''
              : option.name === question.answer
                ? 'is-correct'
                : option.name === picked
                  ? 'is-wrong'
                  : 'is-muted';
          return (
            <button
              key={option.name}
              type="button"
              className={`opt-btn ${state}`}
              onClick={() => answer(option.name)}
            >
              <span className="opt-dot" style={{ background: option.hex }} />
              {option.name}
            </button>
          );
        })}
      </div>

      <div className="round-foot" style={{ width: '100%' }}>
        <div className="stroop-foot">
          <span>
            정답 <b style={{ color: 'var(--mint)' }}>{correct}</b> / 시도 {count}
          </span>
          <span>콤보 {streak}</span>
        </div>
      </div>
    </div>
  );
}
