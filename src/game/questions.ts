export interface ColorOption {
  name: string;
  hex: string;
}

export const COLORS: ColorOption[] = [
  { name: '빨강', hex: '#FF5A6E' },
  { name: '파랑', hex: '#4C9BFF' },
  { name: '초록', hex: '#2EE0A6' },
  { name: '노랑', hex: '#FFC53D' },
];

export interface ColorQuestion {
  kind: 'color';
  word: string;
  ink: ColorOption;
  options: ColorOption[];
  answer: string;
}

export interface MathQuestion {
  kind: 'math';
  text: string;
  answer: number;
  options: number[];
}

export type Question = ColorQuestion | MathQuestion;

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export function shuffle<T>(arr: T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function makeColorQuestion(): ColorQuestion {
  const ink = pick(COLORS);
  const same = Math.random() < 0.22;
  let word = ink.name;
  if (!same) {
    const others = COLORS.filter((c) => c.name !== ink.name);
    word = pick(others).name;
  }
  return {
    kind: 'color',
    word,
    ink,
    options: shuffle(COLORS),
    answer: ink.name,
  };
}

type MathKind = 'add' | 'sub' | 'mul';

function mathCore(kind: MathKind): { text: string; answer: number } {
  if (kind === 'add') {
    const a = rand(13, 79);
    const b = rand(11, 68);
    return { text: `${a} + ${b}`, answer: a + b };
  }
  if (kind === 'sub') {
    const a = rand(45, 99);
    const b = rand(11, a - 8);
    return { text: `${a} − ${b}`, answer: a - b };
  }
  const a = rand(3, 12);
  const b = rand(3, 9);
  return { text: `${a} × ${b}`, answer: a * b };
}

export function makeMathQuestion(): MathQuestion {
  const roll = Math.random();
  const kind: MathKind = roll < 0.42 ? 'add' : roll < 0.76 ? 'sub' : 'mul';
  const { text, answer } = mathCore(kind);
  const distractors = new Set<number>();
  const candidates = [
    answer + 1,
    answer - 1,
    answer + 2,
    answer - 2,
    answer + 10,
    answer - 10,
    answer + (kind === 'mul' ? 3 : 9),
    answer - (kind === 'mul' ? 3 : 9),
  ];
  for (const c of shuffle(candidates)) {
    if (distractors.size >= 3) break;
    if (c !== answer && c >= 0 && Number.isInteger(c)) distractors.add(c);
  }
  while (distractors.size < 3) distractors.add(answer + distractors.size + 3);
  const options = shuffle([answer, ...Array.from(distractors)]);
  return { kind: 'math', text, answer, options };
}

export function makeMixedQuestion(): Question {
  return Math.random() < 0.55 ? makeMathQuestion() : makeColorQuestion();
}
