export type RoundId = 'reflex' | 'stroop' | 'memory' | 'math';

export interface RoundDef {
  id: RoundId;
  stage: number;
  name: string;
  short: string;
  tag: string;
  desc: string;
  /** CSS 색상 변수 이름 (예: '--mint') */
  accent: string;
}

export const ROUNDS: RoundDef[] = [
  {
    id: 'reflex',
    stage: 1,
    name: '순간 반응',
    short: '반응',
    tag: '초록불에만 탭',
    desc: '신호가 바뀌는 순간을 노려 탭하세요. 가짜 신호는 참아야 해요.',
    accent: '--mint',
  },
  {
    id: 'stroop',
    stage: 2,
    name: '색깔 함정',
    short: '색깔',
    tag: '글자 말고 색',
    desc: '글자가 말하는 색이 아니라, 눈에 보이는 글자의 색을 고르세요.',
    accent: '--amber',
  },
  {
    id: 'memory',
    stage: 3,
    name: '순간 기억',
    short: '기억',
    tag: '순서대로 따라 누르기',
    desc: '타일이 반짝인 순서를 기억했다가 그대로 눌러 주세요.',
    accent: '--violet',
  },
  {
    id: 'math',
    stage: 4,
    name: '스피드 암산',
    short: '암산',
    tag: '빠르게 정답 찾기',
    desc: '15초 동안 최대한 많은 계산을 맞히세요. 틀리면 콤보가 끊겨요.',
    accent: '--sky',
  },
];

export const ROUND_MS = 15_000;
export const TOTAL_MS = ROUND_MS * 4;

export interface RoundScore {
  id: RoundId;
  stage: number;
  name: string;
  /** 0 ~ 100 */
  score: number;
}

export interface RunResult {
  baseScore: number;
  bonus: number;
  total: number;
  rounds: RoundScore[];
  grade: string;
  gradeTitle: string;
  percentile: number;
  isNewBest: boolean;
  isTodayBest: boolean;
  streak: number;
  playedAt: number;
}

export interface RoundContext {
  /** 0~100 범위로 누적 (초과분은 화면에서 잘라 표시) */
  add: (delta: number) => void;
  /** 값을 그대로 덮어쓰기 (순간 반응 평균처럼) */
  set: (value: number) => void;
  /** 실수 처리. 쉴드가 있으면 true를 반환하고 점수 패널티는 없다. */
  miss: () => boolean;
  /** 화면 중앙에 +점수 / -점수 플로팅 */
  fx: (text: string, kind: 'good' | 'bad' | 'shield') => void;
}
