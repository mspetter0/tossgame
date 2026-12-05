import type { RoundId, RunResult } from '../game/types';
import { gradeOf } from './score';

const W = 1080;
const H = 1350;

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function spacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
): void {
  let cursor = x;
  for (const ch of text) {
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
}

const BAR_META: Array<{ label: string; key: RoundId; a: string; b: string }> = [
  { label: '순발력', key: 'reflex', a: '#2EE0A6', b: '#7CFFC9' },
  { label: '집중력', key: 'stroop', a: '#FFB020', b: '#FFD76A' },
  { label: '기억력', key: 'memory', a: '#A08DFF', b: '#C9B8FF' },
  { label: '계산력', key: 'math', a: '#3EC9F7', b: '#8FE9FF' },
];

export async function renderShareCard(result: RunResult, runnerTag: string): Promise<string> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      /* 폰트 로딩을 기다리지 못해도 기본 폰트로 그린다 */
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas 2d context unavailable');

  const grade = gradeOf(result.total);

  // 배경
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b1424');
  bg.addColorStop(0.55, '#081020');
  bg.addColorStop(1, '#05080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(130, 90, 0, 130, 90, 720);
  glow.addColorStop(0, 'rgba(49,130,246,.45)');
  glow.addColorStop(1, 'rgba(49,130,246,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(980, 330, 0, 980, 330, 640);
  glow2.addColorStop(0, 'rgba(160,141,255,.3)');
  glow2.addColorStop(1, 'rgba(160,141,255,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255,255,255,.035)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= W; i += 90) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, H);
    ctx.stroke();
  }
  for (let j = 0; j <= H; j += 90) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(W, j);
    ctx.stroke();
  }

  const font = (weight: number, size: number) =>
    `${weight} ${size}px Pretendard, -apple-system, "Apple SD Gothic Neo", sans-serif`;

  // 헤더
  ctx.fillStyle = '#6AA8FF';
  ctx.font = font(700, 30);
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, 'BRAIN PULSE 60', 84, 132, 7);

  ctx.fillStyle = 'rgba(255,255,255,.42)';
  ctx.font = font(600, 26);
  ctx.textAlign = 'right';
  const d = new Date(result.playedAt);
  ctx.fillText(
    `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`,
    W - 84,
    132,
  );
  if (result.isNewBest) {
    ctx.fillStyle = '#FFD76A';
    ctx.font = font(800, 24);
    spacedText(ctx, 'NEW BEST', W - 84 - 116, 186, 4);
  }
  ctx.textAlign = 'left';

  // 등급 링
  const cx = W / 2;
  const cy = 412;
  const r = 148;
  ctx.save();
  const ringGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  ringGrad.addColorStop(0, grade.colorA);
  ringGrad.addColorStop(1, grade.colorB);
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 12;
  ctx.shadowColor = grade.glow;
  ctx.shadowBlur = 60;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = 'rgba(12,20,34,.9)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 22, 0, Math.PI * 2);
  ctx.fill();

  const letterGrad = ctx.createLinearGradient(cx - 60, cy - 110, cx + 60, cy + 60);
  letterGrad.addColorStop(0, '#ffffff');
  letterGrad.addColorStop(1, grade.colorA);
  ctx.fillStyle = letterGrad;
  ctx.font = font(800, 132);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(grade.label, cx, cy - 8);

  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.font = font(600, 24);
  ctx.fillText(grade.title, cx, cy + 76);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // 점수
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.font = font(600, 26);
  ctx.textAlign = 'center';
  ctx.fillText('오늘의 두뇌 점수', cx, 606);

  const scoreGrad = ctx.createLinearGradient(cx - 160, 660, cx + 160, 810);
  scoreGrad.addColorStop(0, '#ffffff');
  scoreGrad.addColorStop(1, '#b9cdff');
  ctx.fillStyle = scoreGrad;
  ctx.font = font(800, 132);
  ctx.fillText(String(result.total), cx - 18, 744);

  const scoreWidth = ctx.measureText(String(result.total)).width;
  ctx.fillStyle = 'rgba(255,255,255,.42)';
  ctx.font = font(600, 34);
  ctx.textAlign = 'left';
  ctx.fillText('점', cx - 18 + scoreWidth / 2 + 14, 740);
  ctx.textAlign = 'center';

  // 백분위 배지
  const badgeText = `오늘 상위 ${result.percentile}%`;
  ctx.font = font(700, 34);
  const bw = ctx.measureText(badgeText).width + 76;
  const bh = 76;
  const bx = cx - bw / 2;
  const by = 792;
  roundRect(ctx, bx, by, bw, bh, bh / 2);
  ctx.fillStyle = 'rgba(49,130,246,.2)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(106,168,255,.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#DCE9FF';
  ctx.fillText(badgeText, cx, by + 50);

  // 영역별 바
  const barLeft = 110;
  const barRight = W - 110;
  let y = 930;
  ctx.textAlign = 'left';
  for (const meta of BAR_META) {
    const score = result.rounds.find((x) => x.id === meta.key)?.score ?? 0;
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.font = font(600, 28);
    ctx.fillText(meta.label, barLeft, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F5F8FF';
    ctx.font = font(800, 30);
    ctx.fillText(String(score), barRight, y);
    ctx.textAlign = 'left';

    const trackY = y + 16;
    roundRect(ctx, barLeft, trackY, barRight - barLeft, 12, 6);
    ctx.fillStyle = 'rgba(255,255,255,.09)';
    ctx.fill();
    const fillW = ((barRight - barLeft) * Math.max(0, Math.min(100, score))) / 100;
    if (fillW > 2) {
      roundRect(ctx, barLeft, trackY, fillW, 12, 6);
      const g = ctx.createLinearGradient(barLeft, 0, barLeft + fillW, 0);
      g.addColorStop(0, meta.a);
      g.addColorStop(1, meta.b);
      ctx.fillStyle = g;
      ctx.fill();
    }
    y += 76;
  }

  // 푸터
  ctx.strokeStyle = 'rgba(255,255,255,.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 1236);
  ctx.lineTo(W - 84, 1236);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.font = font(600, 26);
  ctx.fillText('60초 두뇌·순발력 챌린지', 84, 1284);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,.34)';
  ctx.fillText(`러너 #${runnerTag} · 앱인토스`, W - 84, 1284);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

export function shareMessage(result: RunResult): string {
  return [
    `브레인 펄스 60 · ${result.total}점 (${result.grade})`,
    `오늘 상위 ${result.percentile}% · ${result.streak}일 연속 도전 중`,
    '60초 두뇌·순발력 챌린지, 토스에서 해봐!',
  ].join('\n');
}
