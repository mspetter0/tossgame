import { useEffect, useState } from 'react';
import { IconClose, IconShield, IconSpark } from './Icons';

export function ExitDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = '계속하기',
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="overlay center">
      <div className="dialog" role="alertdialog" aria-label={title}>
        <h3>{title}</h3>
        <p>{message}</p>
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * 웹(미리보기) 환경에서만 쓰는 리워드 광고 시뮬레이션.
 * 실제 앱인토스 번들에서는 SDK의 전면/리워드 광고가 이 자리를 대신한다.
 */
export function AdSimulation({
  reward,
  onDone,
  onCancel,
}: {
  reward: 'shield' | 'bonus';
  onDone: () => void;
  onCancel: () => void;
}) {
  const [left, setLeft] = useState(3);

  useEffect(() => {
    if (left <= 0) {
      onDone();
      return;
    }
    const id = window.setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left, onDone]);

  return (
    <div className="overlay center">
      <div className="ad-stage" role="dialog" aria-label="리워드 광고 시뮬레이션">
        <div style={{ display: 'flex', width: '100%', alignItems: 'center' }}>
          <span className="ad-kicker">웹 미리보기 · 광고 시뮬레이션</span>
          <button
            type="button"
            className="icon-btn"
            onClick={onCancel}
            aria-label="광고 닫기"
            style={{ marginLeft: 'auto', width: 30, height: 30, borderRadius: 9 }}
          >
            <IconClose />
          </button>
        </div>

        <div
          style={{
            width: '100%',
            borderRadius: 18,
            padding: '22px 18px',
            background:
              'linear-gradient(135deg, rgba(49,130,246,.22), rgba(160,141,255,.16)), #101a2e',
            border: '1px solid rgba(106,168,255,.32)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 800,
              letterSpacing: 2,
              color: 'var(--blue-soft)',
            }}
          >
            SPONSORED
          </span>
          <span style={{ fontSize: 18, fontWeight: 800, letterSpacing: -0.5 }}>
            두뇌 체조, 3초면 충분해요
          </span>
          <span style={{ fontSize: 12, color: 'var(--ink-3)', textAlign: 'center', lineHeight: 1.5 }}>
            여기에 실제 리워드 광고가 표시됩니다.
            <br />
            광고를 끝까지 보면 보상이 지급돼요.
          </span>
        </div>

        <div className="ad-count">
          <b>{Math.max(left, 0)}</b>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            fontSize: 12.5,
            fontWeight: 600,
            color: reward === 'shield' ? 'var(--mint)' : 'var(--amber)',
          }}
        >
          {reward === 'shield' ? (
            <>
              <IconShield style={{ width: 16, height: 16 }} />
              실수 방어 쉴드 1개
            </>
          ) : (
            <>
              <IconSpark style={{ width: 16, height: 16 }} />
              15초 보너스 타임
            </>
          )}
        </div>

        <p className="ad-note">
          시뮬레이션이 끝나면 보상이 자동으로 지급돼요.
          <br />
          실제 출시 버전에서는 광고를 끝까지 봐야 보상이 지급됩니다.
        </p>
      </div>
    </div>
  );
}
