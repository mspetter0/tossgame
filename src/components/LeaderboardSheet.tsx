import type { CSSProperties } from 'react';
import type { RankEntry } from '../lib/score';
import { AVATAR_PAIRS } from '../lib/score';
import { IconClose, IconTrophy } from './Icons';

interface Props {
  rows: RankEntry[];
  myRank: number;
  onClose: () => void;
  onOpenToss: () => void;
  tossAvailable: boolean;
}

export default function LeaderboardSheet({ rows, myRank, onClose, onOpenToss, tossAvailable }: Props) {
  const top = rows.slice(0, 10);
  const me = rows.find((r) => r.me);
  const meOutside = myRank > 10;

  const renderRow = (row: RankEntry, index: number) => (
    <div className={`lb-row ${row.me ? 'is-me' : ''}`} key={`${row.name}-${index}`}>
      <span className="lb-rank">{index + 1}</span>
      <span
        className="lb-avatar"
        style={
          {
            '--av-a': AVATAR_PAIRS[index % AVATAR_PAIRS.length][0],
            '--av-b': AVATAR_PAIRS[index % AVATAR_PAIRS.length][1],
          } as CSSProperties
        }
      >
        {row.me ? '나' : row.name.slice(0, 1)}
      </span>
      <span className="lb-name">{row.me ? `나 · 러너 ${row.name}` : row.name}</span>
      <span className="lb-score mono">{row.score}</span>
    </div>
  );

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="오늘의 리더보드">
        <div className="sheet-grip" />
        <div className="sheet-head">
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(255,176,32,.14)',
              color: 'var(--amber)',
              border: '1px solid rgba(255,176,32,.3)',
            }}
          >
            <IconTrophy style={{ width: 18, height: 18 }} />
          </span>
          <div>
            <div className="sheet-title">오늘의 리더보드</div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 2 }}>
              {rows.length}명 참여 · 매일 00:00 갱신
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="닫기"
            style={{ marginLeft: 'auto', width: 34, height: 34 }}
          >
            <IconClose />
          </button>
        </div>

        <div className="sheet-body">
          <div className="lb-list">{top.map((row, i) => renderRow(row, i))}</div>

          {meOutside && me && (
            <>
              <div className="lb-divider" />
              <div className="lb-list">{renderRow(me, myRank - 1)}</div>
            </>
          )}

          <p className="lb-note">
            * 오늘의 리더보드는 기기에서 생성한 예시 랭킹이에요. 앱인토스 게임센터 리더보드와는 별개이며,
            출시 후에는 토스 게임센터 순위가 함께 표시될 수 있어요.
          </p>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ marginTop: 10 }}
            onClick={onOpenToss}
          >
            <IconTrophy style={{ width: 16, height: 16 }} />
            {tossAvailable ? '토스 게임센터 리더보드 열기' : '토스 게임센터 리더보드 (앱인토스 전용)'}
          </button>
        </div>
      </div>
    </div>
  );
}
