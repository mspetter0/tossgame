import type { CSSProperties } from 'react';
import { ROUNDS } from '../game/types';
import type { Profile } from '../lib/profile';
import { percentileTop, todayKey } from '../lib/score';
import { rewardNeedsAd } from '../lib/reward';
import { ROUND_ICONS, IconFlame, IconShield, IconSoundOff, IconSoundOn, IconTrophy, IconChevron, IconPlay } from '../components/Icons';

interface Props {
  profile: Profile;
  runnerTag: string;
  onStart: () => void;
  onShield: () => void;
  onLeaderboard: () => void;
  onToggleSound: () => void;
}

const ACCENT_STYLE: Record<string, CSSProperties> = {
  reflex: {
    '--accent': '#2EE0A6',
    '--accent-soft': 'rgba(46,224,166,.12)',
    '--accent-line': 'rgba(46,224,166,.26)',
  } as CSSProperties,
  stroop: {
    '--accent': '#FFB020',
    '--accent-soft': 'rgba(255,176,32,.12)',
    '--accent-line': 'rgba(255,176,32,.26)',
  } as CSSProperties,
  memory: {
    '--accent': '#A08DFF',
    '--accent-soft': 'rgba(160,141,255,.12)',
    '--accent-line': 'rgba(160,141,255,.26)',
  } as CSSProperties,
  math: {
    '--accent': '#3EC9F7',
    '--accent-soft': 'rgba(62,201,247,.12)',
    '--accent-line': 'rgba(62,201,247,.26)',
  } as CSSProperties,
};

export default function HomeScreen({
  profile,
  runnerTag,
  onStart,
  onShield,
  onLeaderboard,
  onToggleSound,
}: Props) {
  const key = todayKey();
  const todayBest = profile.todayBest[key] ?? 0;
  const topPercent = todayBest > 0 ? percentileTop(todayBest) : null;
  const hasShield = profile.shieldDate === key;
  const shieldGate = rewardNeedsAd() ? '광고 보면 1회 방어' : '누르면 바로 1회 방어';

  return (
    <div className="screen home">
      <div className="topbar">
        <div className="brand">
          <span className="brand-mark" />
          <span className="brand-text">
            <span className="brand-name">브레인 펄스 60</span>
            <span className="brand-sub">BRAIN PULSE</span>
          </span>
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className={`icon-btn ${profile.sound ? 'is-on' : ''}`}
            onClick={onToggleSound}
            aria-label={profile.sound ? '사운드 끄기' : '사운드 켜기'}
          >
            {profile.sound ? <IconSoundOn /> : <IconSoundOff />}
          </button>
          <button type="button" className="icon-btn" onClick={onLeaderboard} aria-label="리더보드">
            <IconTrophy />
          </button>
        </div>
      </div>

      <div className="scroll home-scroll">
        <div className="hero">
          <div className="orb" aria-hidden>
            <span className="orb-ring" />
            <span className="orb-ring" />
            <span className="orb-ring" />
            <div className="orb-core">
              <div>
                <div className="orb-num">60</div>
                <div className="orb-unit">SECOND</div>
              </div>
            </div>
          </div>
          <h1 className="hero-title">
            60초, 두뇌를<br />
            최대 출력으로
          </h1>
          <p className="hero-desc">
            순발력 · 집중력 · 기억력 · 계산력
            <br />
            네 번의 스테이지가 <b>15초씩</b> 이어집니다
          </p>
          <span className="chip runner-chip">
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 99,
                background: 'var(--mint)',
                boxShadow: '0 0 8px var(--mint)',
              }}
            />
            러너 #{runnerTag}
          </span>
        </div>

        <div className="stats">
          <div className="stat">
            <div className="stat-label">오늘 최고</div>
            <div className="stat-value mono">
              {todayBest > 0 ? todayBest : '–'}
              <small>점</small>
            </div>
          </div>
          <div className="stat">
            <div className="stat-label">최고 기록</div>
            <div className="stat-value mono">
              {profile.best > 0 ? profile.best : '–'}
              <small>점</small>
            </div>
          </div>
          <div className={`stat ${profile.streak >= 3 ? 'is-hot' : ''}`}>
            <div className="stat-label">연속 도전</div>
            <div className="stat-value mono">
              {profile.streak}
              <small>일</small>
            </div>
          </div>
        </div>

        {topPercent !== null && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              marginTop: 9,
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--ink-3)',
            }}
          >
            <span style={{ color: 'var(--blue-soft)', fontWeight: 700 }}>오늘 상위 {topPercent}%</span>
            <span>· 매일 자정에 랭킹이 갱신돼요</span>
          </div>
        )}

        <div className="stage-grid">
          {ROUNDS.map((r) => {
            const Icon = ROUND_ICONS[r.id];
            return (
              <div className="stage-card" key={r.id} style={ACCENT_STYLE[r.id]}>
                <span className="stage-icon">
                  <Icon />
                </span>
                <span className="stage-meta">
                  <span className="stage-name">
                    {r.stage}. {r.name}
                  </span>
                  <span className="stage-tag">{r.tag}</span>
                </span>
              </div>
            );
          })}
        </div>

        <div className="home-spacer" />

        <div className="cta-area">
          <button type="button" className="btn btn-primary" onClick={onStart}>
            <IconPlay style={{ width: 18, height: 18 }} />
            60초 챌린지 시작
          </button>

          <button
            type="button"
            className={`shield-strip ${hasShield ? 'is-ready' : ''}`}
            onClick={onShield}
          >
            <IconShield />
            <span className="shield-strip-text">
              {hasShield ? (
                <>
                  <b>실수 방어 쉴드</b> 준비됨 · 실수 1회를 막아줘요
                </>
              ) : (
                <>
                  <b>실수 방어 쉴드</b> · {shieldGate}
                </>
              )}
            </span>
            <span className="shield-strip-side">{hasShield ? '준비 완료' : '무료'}</span>
          </button>

          <div className="home-foot">
            <span className="muted" style={{ fontSize: 11.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <IconFlame style={{ width: 13, height: 13, color: 'var(--amber)' }} />
              {profile.plays > 0 ? `지금까지 ${profile.plays}판` : '첫 판이 가장 어려워요'}
            </span>
            <button type="button" className="link-btn" onClick={onLeaderboard}>
              오늘의 리더보드
              <IconChevron style={{ width: 13, height: 13 }} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
