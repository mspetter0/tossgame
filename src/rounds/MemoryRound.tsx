import { useEffect, useRef, useState } from 'react';
import { audio } from '../lib/audio';
import type { RoundContext } from '../game/types';
import { shuffle } from '../game/questions';

interface Props {
  ctx: RoundContext;
}

const PUZZLES = [
  { size: 3, len: 4 },
  { size: 4, len: 5 },
  { size: 4, len: 6 },
];

export default function MemoryRound({ ctx }: Props) {
  const [idx, setIdx] = useState(0);
  const [size, setSize] = useState(3);
  const [seq, setSeq] = useState<number[]>([]);
  const [phase, setPhase] = useState<'reveal' | 'input' | 'done'>('reveal');
  const [inputIdx, setInputIdx] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [hit, setHit] = useState<number | null>(null);
  const [bad, setBad] = useState<number | null>(null);
  const tapTimers = useRef<number[]>([]);
  const phaseRef = useRef<'reveal' | 'input' | 'done'>('reveal');
  const idxRef = useRef(0);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  phaseRef.current = phase;
  idxRef.current = idx;

  useEffect(() => {
    const puzzle = PUZZLES[idx];
    if (!puzzle) {
      setPhase('done');
      return;
    }
    const total = puzzle.size * puzzle.size;
    const pool = Array.from({ length: total }, (_, i) => i);
    const nextSeq = shuffle(pool).slice(0, puzzle.len);
    const timers: number[] = [];
    setSize(puzzle.size);
    setSeq(nextSeq);
    setInputIdx(0);
    setLit(null);
    setBad(null);
    setPhase('reveal');

    let i = 0;
    const revealNext = () => {
      if (i >= nextSeq.length) {
        timers.push(window.setTimeout(() => setPhase('input'), 260));
        return;
      }
      const tile = nextSeq[i];
      i += 1;
      setLit(tile);
      timers.push(
        window.setTimeout(() => {
          setLit(null);
          timers.push(window.setTimeout(revealNext, 90));
        }, 340),
      );
    };
    timers.push(window.setTimeout(revealNext, 320));

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [idx]);

  useEffect(
    () => () => {
      tapTimers.current.forEach((id) => window.clearTimeout(id));
    },
    [],
  );

  // 입력 제한 시간: 아무것도 누르지 않으면 다음 퍼즐로 넘어가 15초를 낭비하지 않게 한다.
  useEffect(() => {
    if (phase !== 'input') return;
    const limit = 3200 + (PUZZLES[idx]?.len ?? 4) * 380;
    const at = idx;
    const timer = window.setTimeout(() => {
      if (phaseRef.current !== 'input' || idxRef.current !== at) return;
      setPhase('done');
      audio.sfx('wrong');
      ctxRef.current.fx('시간 초과', 'bad');
      tapTimers.current.push(window.setTimeout(() => setIdx((v) => v + 1), 640));
    }, limit);
    return () => window.clearTimeout(timer);
  }, [phase, idx]);

  const schedule = (fn: () => void, ms: number) => {
    tapTimers.current.push(window.setTimeout(fn, ms));
  };

  const tap = (tile: number) => {
    if (phase !== 'input' || seq.length === 0) return;
    if (tile === seq[inputIdx]) {
      const unit = 100 / 3 / seq.length;
      ctxRef.current.add(unit);
      setHit(tile);
      schedule(() => setHit(null), 170);
      audio.sfx('tap');
      if (inputIdx + 1 >= seq.length) {
        setPhase('done');
        audio.sfx('correct', 5);
        ctxRef.current.fx('완벽!', 'good');
        schedule(() => setIdx((v) => v + 1), 540);
      } else {
        setInputIdx(inputIdx + 1);
      }
      return;
    }
    const shielded = ctxRef.current.miss();
    if (!shielded) {
      ctxRef.current.add(-4);
      ctxRef.current.fx('−4', 'bad');
    }
    setBad(tile);
    setPhase('done');
    audio.sfx('wrong');
    schedule(() => setIdx((v) => v + 1), 700);
  };

  const puzzle = PUZZLES[idx];
  const tiles = size * size;

  return (
    <div className="round-body">
      <div className="mem-wrap">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 'min(84vw, 320px)' }}>
          <span className="chip" style={{ padding: '4px 9px', fontSize: 11 }}>
            {puzzle ? `${puzzle.size}×${puzzle.size} · ${puzzle.len}개` : '완료'}
          </span>
          <span className="mem-status" style={{ flex: 1, textAlign: 'right' }}>
            {phase === 'reveal' && '순서를 기억하세요'}
            {phase === 'input' && (
              <>
                따라 누르세요 <b>{inputIdx}</b>/{seq.length}
              </>
            )}
            {phase === 'done' && '다음 타일 준비 중'}
          </span>
        </div>

        {puzzle ? (
          <div
            className="mem-grid"
            style={{
              gridTemplateColumns: `repeat(${size}, 1fr)`,
              gap: size === 4 ? 8 : 10,
            }}
          >
            {Array.from({ length: tiles }, (_, tile) => (
              <button
                key={tile}
                type="button"
                className={`mem-tile ${lit === tile ? 'is-lit' : ''} ${
                  hit === tile ? 'is-hit' : ''
                } ${bad === tile ? 'is-bad' : ''}`}
                onPointerDown={() => tap(tile)}
                aria-label={`타일 ${tile + 1}`}
              />
            ))}
          </div>
        ) : (
          <div className="mem-grid" style={{ placeItems: 'center' }}>
            <span className="muted" style={{ fontSize: 14 }}>
              모든 타일 완료!
            </span>
          </div>
        )}

        <div className="mem-progress">
          {seq.map((_, i) => (
            <span key={i} className={`mem-dot ${i < inputIdx ? 'is-done' : ''}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
