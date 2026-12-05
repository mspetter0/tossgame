import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { RunResult } from '../game/types';
import { ROUNDS } from '../game/types';
import { commentFor, gradeOf } from '../lib/score';
import { rewardNeedsAd } from '../lib/reward';
import type { RankEntry } from '../lib/score';
import { IconChevron, IconFlame, IconHome, IconShare, IconSpark, IconTrophy } from '../components/Icons';

interface Props {
  result: RunResult;
  bonusAvailable: boolean;
  leaderRows: RankEntry[];
  myRankNo: number;
  onBonus: () => void;
  onRetry: () => void;
  onHome: () => void;
  onShare: () => void;
  onLeaderboard: () => void;
}

const BAR_COLORS: Record<string, { a: string; b: string; glow: string }> = {
  reflex: { a: '#2EE0A6', b: '#7CFFC9', glow: 'rgba(46,224,166,.5)' },
  stroop: { a: '#FFB020', b: '#FFD76A', glow: 'rgba(255,176,32,.5)' },
  memory: { a: '#A08DFF', b: '#C9B8FF', glow: 'rgba(160,141,255,.5)' },
  math: { a: '#3EC9F7', b: '#8FE9FF', glow: 'rgba(62,201,247,.5)' },
};

function Radar({ values }: { values: number[] }) {
  const cx = 50;
  const cy = 50;
  const maxR = 32;
  const angle = (i: number) => ((-90 + i * 90) * Math.PI) / 180;
  const point = (i: number, ratio: number) => {
    const a = angle(i);
    return [cx + maxR * ratio * Math.cos(a), cy + maxR * ratio * Math.sin(a)];
  };
  const grid = [0.25, 0.5, 0.75, 1].map((ratio) =>
    values
      .map((_, i) => {
        const [x, y] = point(i, ratio);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' '),
  );
  const data = values
    .map((v, i) => {
      const [x, y] = point(i, Math.max(0.06, v / 100));
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const labels = ['순발력', '집중력', '기억력', '계산력'];

  return (
    <svg className="radar" viewBox="0 0 100 100" role="img" aria-label="영역별 점수 레이더">
      {grid.map((g, i) => (
        <polygon
          key={i}
          points={g}
          fill={i === 3 ? 'rgba(255,255,255,.03)' : 'none'}
          stroke="rgba(255,255,255,.11)"
          strokeWidth="0.5"
        />
      ))}
      {values.map((_, i) => {
        const [x, y] = point(i, 1);
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={x}
            y2={y}
            stroke="rgba(255,255,255,.1)"
            strokeWidth="0.5"
          />
        );
      })}
      <polygon
        points={data}
        fill="rgba(73,149,255,.26)"
        stroke="#6AA8FF"
        strokeWidth="1.4"
        strokeLinejoin="round"
        style={{ filter: 'drop-shadow(0 0 4px rgba(106,168,255,.6))' }}
      />
      {values.map((v, i) => {
        const [x, y] = point(i, Math.max(0.06, v / 100));
        return <circle key={i} cx={x} cy={y} r="1.6" fill="#EAF2FF" />;
      })}
      {labels.map((label, i) => {
        const a = angle(i);
        const x = cx + (maxR + 11) * Math.cos(a);
        const y = cy + (maxR + 11) * Math.sin(a) + 2.4;
        const anchor = i === 1 ? 'start' : i === 3 ? 'end' : 'middle';
        return (
          <text key={label} x={x} y={y} textAnchor={anchor} className="radar-label">
            {label}
          </text>
        );
      })}
    </svg>
  );
}

export default function ResultScreen({
  result,
  bonusAvailable,
  leaderRows,
  myRankNo,
  onBonus,
  onRetry,
  onHome,
  onShare,
  onLeaderboard,
}: Props) {
  const grade = gradeOf(result.total);
  const [shown, setShown] = useState(0);
  const rafRef = useRef(0);

  useEffect(() => {
    const start = performance.now();
    const dur = 950;
    const from = 0;
    const to = result.total;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(from + (to - from) * eased));
      if (t < 1) rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafRef.current);
  }, [result.total]);

  const values = ROUNDS.map((r) => result.rounds.find((x) => x.id === r.id)?.score ?? 0);
  return (
    <div className="screen result">
      <div className="topbar">
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: 1.6, color: 'var(--ink-3)' }}>
            RESULT
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, letterSpacing: -0.3, marginTop: 2 }}>
            오늘의 두뇌 리포트
          </div>
        </div>
        <div className="topbar-actions">
          <button type="button" className="icon-btn" onClick={onHome} aria-label="홈으로">
            <IconHome />
          </button>
        </div>
      </div>

      <div className="result-scroll">
        <div className="grade-block">
          <div
            className="grade-badge"
            style={
              {
                '--grade-a': grade.colorA,
                '--grade-b': grade.colorB,
                '--grade-glow': grade.glow,
              } as CSSProperties
            }
          >
            <span className="grade-ring" />
            <div className="grade-core">
              <span className="grade-letter" style={{ backgroundImage: `linear-gradient(180deg, #fff, ${grade.colorA})` }}>
                {grade.label}
              </span>
              <span className="grade-title">{grade.title}</span>
            </div>
          </div>

          <div className="score-line">
            <span className="score-value mono">{shown}</span>
            <span className="score-unit">/ 460점</span>
          </div>

          <div className="percentile-pill">
            <IconTrophy />
            오늘 <b>상위 {result.percentile}%</b>
            {myRankNo > 0 && <span style={{ opacity: 0.7, fontWeight: 600 }}>· {myRankNo}위</span>}
          </div>

          <div className="result-tags">
            {result.isNewBest && (
              <span className="tag is-record">
                <IconSpark /> 개인 최고 기록
              </span>
            )}
            {!result.isNewBest && result.isTodayBest && (
              <span className="tag is-record">
                <IconSpark /> 오늘 최고
              </span>
            )}
            <span className="tag">
              <IconFlame style={{ color: 'var(--amber)' }} /> {result.streak}일 연속
            </span>
            {result.bonus > 0 && (
              <span className="tag" style={{ color: 'var(--mint)' }}>
                보너스 +{result.bonus}
              </span>
            )}
          </div>
        </div>

        <div className="card analysis">
          <div className="section-title">
            <span className="dot" />
            영역별 분석
          </div>
          <div className="radar-wrap">
            <Radar values={values} />
            <div className="bars">
              {ROUNDS.map((r) => {
                const score = result.rounds.find((x) => x.id === r.id)?.score ?? 0;
                const c = BAR_COLORS[r.id];
                return (
                  <div className="bar-row" key={r.id}>
                    <div className="bar-head">
                      {r.short}
                      <i>{commentFor(r.id, score)}</i>
                      <b className="mono">{score}</b>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={
                          {
                            width: `${score}%`,
                            '--bar-a': c.a,
                            '--bar-b': c.b,
                            '--bar-glow': c.glow,
                          } as CSSProperties
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <p className="analysis-note">{grade.note}</p>
        </div>

        <button type="button" className="leaderboard-teaser" onClick={onLeaderboard}>
          <span className="lb-teaser-rank">{myRankNo}위</span>
          <span className="lb-teaser-text">
            오늘 <b>{leaderRows.length}명</b> 중 {myRankNo}위 · 1위 {leaderRows[0]?.score ?? '-'}점
          </span>
          <IconChevron />
        </button>

      </div>

      <div className="result-actions">
        {bonusAvailable && (
          <button type="button" className="btn bonus-btn" onClick={onBonus}>
            <span className="btn-badge">{rewardNeedsAd() ? '광고' : '무료'}</span>
            15초 보너스 타임
            <IconSpark style={{ width: 17, height: 17 }} />
          </button>
        )}
        <div className="result-actions-row">
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            한 판 더 도전
          </button>
          <button
            type="button"
            className="icon-btn action-square"
            onClick={onShare}
            aria-label="공유 카드"
          >
            <IconShare />
          </button>
          <button
            type="button"
            className="icon-btn action-square"
            onClick={onLeaderboard}
            aria-label="리더보드"
          >
            <IconTrophy />
          </button>
        </div>
      </div>

    </div>
  );
}
