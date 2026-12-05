import type { RoundId } from '../game/types';

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dayDiff(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const da = Date.UTC(ay, am - 1, ad);
  const db = Date.UTC(by, bm - 1, bd);
  return Math.round((db - da) / 86_400_000);
}

/** 표준정규분포 CDF (Abramowitz–Stegun 7.1.26) */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  let p =
    d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  if (z > 0) p = 1 - p;
  return clamp(p, 0, 1);
}

/**
 * 오늘의 백분위 모델.
 * 서버 랭킹이 없는 초기 버전에서는 총점(0~460)을 정규분포로 환산해
 * "상위 X%"를 보여준다. 앱인토스 게임센터 리더보드가 연결되면 이 함수만
 * 서버 응답으로 바꾸면 된다.
 */
export function percentileTop(total: number): number {
  const z = (total - 206) / 56;
  const top = (1 - normalCdf(z)) * 100;
  return clamp(Math.round(top * 10) / 10, 0.1, 99.0);
}

export interface Grade {
  label: string;
  title: string;
  colorA: string;
  colorB: string;
  glow: string;
  note: string;
}

export function gradeOf(total: number): Grade {
  if (total >= 355)
    return {
      label: 'S+',
      title: '두뇌 풀파워',
      colorA: '#FFD76A',
      colorB: '#FF9F1C',
      glow: 'rgba(255, 176, 32, .55)',
      note: '네 영역이 모두 날카로워요. 오늘의 기록을 노려볼 만해요.',
    };
  if (total >= 320)
    return {
      label: 'S',
      title: '상위 1% 두뇌',
      colorA: '#8FE9FF',
      colorB: '#3E9BFF',
      glow: 'rgba(62, 201, 247, .5)',
      note: '판단과 기억이 빠릅니다. 남은 건 반응 속도뿐이에요.',
    };
  if (total >= 275)
    return {
      label: 'A',
      title: '날카로운 두뇌',
      colorA: '#7CFFC9',
      colorB: '#2EE0A6',
      glow: 'rgba(46, 224, 166, .45)',
      note: '안정적인 두뇌 회전이에요. 한 판만 더 돌리면 등급이 바뀔 수 있어요.',
    };
  if (total >= 225)
    return {
      label: 'B',
      title: '평균 이상',
      colorA: '#C9B8FF',
      colorB: '#8B7DFF',
      glow: 'rgba(160, 141, 255, .45)',
      note: '기본기는 충분해요. 실수를 줄이면 점수가 크게 올라요.',
    };
  if (total >= 165)
    return {
      label: 'C',
      title: '성장 중',
      colorA: '#A9C6FF',
      colorB: '#5B8DEF',
      glow: 'rgba(91, 141, 239, .4)',
      note: '오늘은 워밍업. 두 번째 판이 진짜 기록이에요.',
    };
  return {
    label: 'D',
    title: '워밍업 필요',
    colorA: '#FFB3C1',
    colorB: '#FF6F8B',
    glow: 'rgba(255, 111, 139, .4)',
    note: '천천히 다시 해봐요. 처음 한 판은 늘 이래요.',
  };
}

export function commentFor(id: RoundId, score: number): string {
  if (score >= 85) {
    if (id === 'reflex') return '번개 반사';
    if (id === 'stroop') return '함정 사냥꾼';
    if (id === 'memory') return '사진 기억';
    return '인간 계산기';
  }
  if (score >= 65) {
    if (id === 'reflex') return '빠른 손';
    if (id === 'stroop') return '집중 유지';
    if (id === 'memory') return '안정적';
    return '정확함';
  }
  if (score >= 40) {
    if (id === 'reflex') return '조금 더 빠르게';
    if (id === 'stroop') return '색에 집중';
    if (id === 'memory') return '한 번 더';
    return '속도 연습';
  }
  if (id === 'reflex') return '가짜 신호 주의';
  if (id === 'stroop') return '글자에 속았어요';
  if (id === 'memory') return '순서를 기억해요';
  return '시간이 부족했어요';
}

/* ---------------- 오늘의 리더보드 (로컬 시뮬레이션) ---------------- */

export interface RankEntry {
  name: string;
  score: number;
  me?: boolean;
}

const BOT_NAMES = [
  '0.1초의남자',
  '두뇌풀가동',
  '기억력천재',
  '암산고수',
  '초록불만보임',
  '뇌가젤리',
  '집중력부자',
  '샤프슈터',
  '오늘도한판',
  '반사신경갑',
  '색깔요정',
  '머리쓰는사람',
  '스피드러너',
  '눈썰미왕',
  '기억은선택',
  '암산은손으로',
  '느긋한두뇌',
  '한번더',
  '퇴근후챌린지',
  '두뇌샤워',
  '집중3초',
  '퍼즐러버',
  '뇌파전성시대',
  '깜빡이',
  '오답노트',
  '순발력장인',
  '계산기아님',
  '기억의틈',
  '초집중모드',
  '두뇌체조',
  '반짝반짝',
  '무념무상',
  '타이머와함께',
  '한판만더',
  '뇌가반짝',
  '스코어헌터',
  '천천히정확히',
  '눈과손의합',
  '오늘의기록',
  '챌린지중독',
  '두뇌런',
  '한줄기집중',
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 날짜별로 같은 결과가 나오는 봇 점수표 */
export function dailyBots(dateKey: string): RankEntry[] {
  const rand = mulberry32(hashSeed(dateKey));
  const rows: RankEntry[] = BOT_NAMES.map((name) => {
    // 평균 208, 표준편차 60의 정규분포를 박스-뮬러로 생성
    const u1 = Math.max(rand(), 0.0001);
    const u2 = rand();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    const score = Math.round(clamp(208 + z * 60, 48, 398));
    return { name, score };
  });
  rows.sort((a, b) => b.score - a.score);
  return rows;
}

export function rankWithMe(bots: RankEntry[], myBest: number, myName: string): RankEntry[] {
  const rows = bots.slice();
  rows.push({ name: myName, score: myBest, me: true });
  rows.sort((a, b) => b.score - a.score || (a.me ? -1 : 1));
  return rows;
}

export function myRank(rows: RankEntry[]): number {
  return rows.findIndex((r) => r.me) + 1;
}

export const AVATAR_PAIRS = [
  ['#4C9BFF', '#1B64DA'],
  ['#8B7DFF', '#5B47D6'],
  ['#2EE0A6', '#0E9E76'],
  ['#FFB020', '#D97B00'],
  ['#FF6F8B', '#C93F5D'],
  ['#3EC9F7', '#1287C9'],
];
