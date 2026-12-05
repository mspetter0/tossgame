import { IconClose, IconShare } from './Icons';

interface Props {
  image: string | null;
  loading: boolean;
  onClose: () => void;
  onSave: () => void;
  onSystemShare: () => void;
}

export default function ShareSheet({ image, loading, onClose, onSave, onSystemShare }: Props) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="결과 공유">
        <div className="sheet-grip" />
        <div className="sheet-head">
          <div>
            <div className="sheet-title">결과 카드 공유</div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-3)', marginTop: 2 }}>
              이미지로 저장하거나 친구에게 보내세요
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
          <div className="share-preview">
            {image ? (
              <img src={image} alt="브레인 펄스 60 결과 카드" />
            ) : (
              <div
                style={{
                  aspectRatio: '4 / 5',
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--ink-3)',
                  fontSize: 13,
                }}
              >
                {loading ? '카드를 만드는 중…' : '카드를 만들지 못했어요'}
              </div>
            )}
          </div>
          <div className="share-actions">
            <button type="button" className="btn btn-ghost" onClick={onSave} disabled={!image}>
              이미지 저장
            </button>
            <button type="button" className="btn btn-primary" onClick={onSystemShare} disabled={!image}>
              <IconShare style={{ width: 17, height: 17 }} />
              공유하기
            </button>
          </div>
          <p className="lb-note" style={{ marginTop: 10 }}>
            * 앱인토스 안에서는 공유 시트로 문구가 전달되고, 브라우저에서는 이미지 저장이 함께 지원돼요.
          </p>
        </div>
      </div>
    </div>
  );
}
