import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../lib/audio';
import { makeColorQuestion, makeMathQuestion } from '../game/questions';
import type { Question } from '../game/questions';

interface Props {
  mode: 'math' | 'mixed';
  onPoint: (points: number) => void;
  onMiss: () => boolean;
  fx: (text: string, kind: 'good' | 'bad' | 'shield') => void;
}

function nextQuestion(mode: 'math' | 'mixed'): Question {
  if (mode === 'math') return makeMathQuestion();
  return Math.random() < 0.55 ? makeMathQuestion() : makeColorQuestion();
}

export default function SpeedQuiz({ mode, onPoint, onMiss, fx }: Props) {
  const [question, setQuestion] = useState<Question>(() => nextQuestion(mode));
  const [picked, setPicked] = useState<string | number | null>(null);
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState(false);
  const lockedRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const advance = useCallback((delay: number) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setQuestion(nextQuestion(mode));
      setPicked(null);
      setFlash(false);
      lockedRef.current = false;
    }, delay);
  }, [mode]);

  const answer = (value: string | number) => {
    if (lockedRef.current) return;
    lockedRef.current = true;
    setPicked(value);
    const isCorrect = value === question.answer;
    if (isCorrect) {
      const points = 5 + Math.min(streak, 4);
      onPoint(points);
      fx(`+${points}`, 'good');
      setStreak((s) => s + 1);
      setFlash(true);
      audio.sfx('correct', Math.min(streak, 4));
      advance(170);
    } else {
      const shielded = onMiss();
      if (!shielded) {
        onPoint(-5);
        fx('−5', 'bad');
      }
      setStreak(0);
      audio.sfx('wrong');
      advance(440);
    }
  };

  const stateFor = (isAnswer: boolean, isPicked: boolean): string => {
    if (picked === null) return '';
    if (isAnswer) return 'is-correct';
    return isPicked ? 'is-wrong' : 'is-muted';
  };

  return (
    <div className="round-body">
      {streak >= 2 && (
        <div className="combo-badge" style={{ position: 'absolute', top: 0, right: 2 }}>
          연속 {streak}
        </div>
      )}

      {question.kind === 'math' ? (
        <div className="math-q">{question.text}</div>
      ) : (
        <div className="stroop-word pop" style={{ color: question.ink.hex }}>
          {question.word}
        </div>
      )}

      <div className="option-grid" style={{ marginTop: question.kind === 'color' ? 2 : 0 }}>
        {question.kind === 'math'
          ? question.options.map((value) => (
              <button
                key={value}
                type="button"
                className={`opt-btn num-btn ${stateFor(value === question.answer, value === picked)}`}
                onClick={() => answer(value)}
              >
                {value}
              </button>
            ))
          : question.options.map((option) => (
              <button
                key={option.name}
                type="button"
                className={`opt-btn ${stateFor(
                  option.name === question.answer,
                  option.name === picked,
                )}`}
                onClick={() => answer(option.name)}
              >
                <span className="opt-dot" style={{ background: option.hex }} />
                {option.name}
              </button>
            ))}
      </div>

      {question.kind === 'color' && (
        <p className="round-prompt" style={{ marginTop: 2 }}>
          글자의 <b>색깔</b>을 고르세요
        </p>
      )}
      {flash && <span className="sr-only">정답</span>}
    </div>
  );
}
