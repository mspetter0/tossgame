/**
 * 앱인토스(Apps in Toss) 브릿지 어댑터
 * ---------------------------------------------------------------
 * 실제 SDK: @apps-in-toss/web-framework 3.x
 * - 저장소: Storage.getItem / setItem
 * - 사용자: User.getAnonymousKey (해시) → 러너 태그로만 사용
 * - 광고: loadFullScreenAd → showFullScreenAd (userEarnedReward 수신 시에만 보상)
 * - 리더보드: Game.setLeaderboardScore / Game.openLeaderboard
 * - 공유: Share.sendMessage
 * - 뒤로가기: graniteEvent의 backEvent
 * - 화면 닫기: Screen.close
 *
 * 토스 웹뷰가 아닌 일반 브라우저(로컬 개발·GitHub Pages)에서는
 * 같은 인터페이스의 웹 폴백(localStorage, 3초 광고 시뮬레이션, navigator.share)을 쓴다.
 */
import {
  Device,
  Game,
  SafeArea,
  Screen,
  Share,
  Storage,
  User,
  graniteEvent,
  loadFullScreenAd,
  showFullScreenAd,
} from '@apps-in-toss/web-framework';

export type Platform = 'toss' | 'web';
export type ShareResult = 'shared' | 'copied' | 'canceled' | 'failed';
export type HapticKind = 'tap' | 'success' | 'error' | 'wiggle';

const REWARDED_AD_GROUP_ID: string =
  (import.meta.env.VITE_AIT_REWARDED_AD_GROUP_ID as string | undefined)?.trim() ?? '';

const STORAGE_PREFIX = 'brainpulse60:';
const FALLBACK_ID_KEY = `${STORAGE_PREFIX}device-id`;

const memoryStore = new Map<string, string>();

function isTossWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as { ReactNativeWebView?: unknown };
  return w.ReactNativeWebView != null;
}

function webGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

function webSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryStore.set(key, value);
  }
}

function randomTag(): string {
  const bytes = new Uint8Array(2);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else {
    bytes[0] = Math.floor(Math.random() * 256);
    bytes[1] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export interface TossBridge {
  platform: Platform;
  isToss: boolean;
  /** 익명 사용자 키에서 만든 4자리 러너 태그 */
  runnerTag: string;
  ready: Promise<void>;
  store: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<void>;
  };
  ads: {
    supported: boolean;
    preload(): void;
    /** 광고를 끝까지 본 경우에만 true */
    show(): Promise<boolean>;
  };
  leaderboard: {
    supported: boolean;
    submit(score: number): Promise<boolean>;
    open(): Promise<void>;
  };
  share(message: string): Promise<ShareResult>;
  haptic(kind: HapticKind): void;
  close(): Promise<void>;
  /** 세로 모드 고정 (지원 버전에서만) */
  lockOrientation(): void;
  /** 반환값: 구독 해제 함수 */
  onBack(handler: () => void): () => void;
}

class Bridge implements TossBridge {
  readonly isToss = isTossWebView();
  readonly platform: Platform = this.isToss ? 'toss' : 'web';
  runnerTag = 'GUEST';
  ready: Promise<void>;
  private adLoaded = false;
  private adLoading = false;

  constructor() {
    this.ready = this.init();
  }

  private async init(): Promise<void> {
    const storedTag = await this.store.get(`${STORAGE_PREFIX}runner-tag`);
    if (storedTag) {
      this.runnerTag = storedTag;
      return;
    }
    let tag = randomTag();
    if (this.isToss) {
      try {
        if (User.getAnonymousKey.isSupported()) {
          const key = await User.getAnonymousKey();
          const hash = (key as { hash?: string }).hash;
          if (hash && hash.length >= 4) tag = hash.slice(-4).toUpperCase();
        }
      } catch {
        /* 익명 키를 못 받아도 게임 진행에는 영향이 없다 */
      }
    }
    this.runnerTag = tag;
    await this.store.set(`${STORAGE_PREFIX}runner-tag`, tag);
  }

  store = {
    get: async (key: string): Promise<string | null> => {
      if (this.isToss) {
        try {
          return await Storage.getItem(key);
        } catch {
          return null;
        }
      }
      return webGet(key);
    },
    set: async (key: string, value: string): Promise<void> => {
      if (this.isToss) {
        try {
          await Storage.setItem(key, value);
        } catch {
          /* 저장 실패는 조용히 넘긴다 (다음 판에 다시 시도) */
        }
        return;
      }
      webSet(key, value);
    },
  };

  ads = {
    supported: this.isToss && REWARDED_AD_GROUP_ID.length > 0,
    preload: (): void => {
      if (!this.isToss || !REWARDED_AD_GROUP_ID) return;
      if (this.adLoaded || this.adLoading) return;
      try {
        if (!loadFullScreenAd.isSupported()) return;
        this.adLoading = true;
        const cleanup = loadFullScreenAd({
          options: { adGroupId: REWARDED_AD_GROUP_ID },
          onEvent: (event) => {
            if (event.type === 'loaded') {
              this.adLoaded = true;
              this.adLoading = false;
              cleanup();
            }
          },
          onError: () => {
            this.adLoading = false;
            cleanup();
          },
        });
      } catch {
        this.adLoading = false;
      }
    },
    show: (): Promise<boolean> => {
      if (!this.isToss || !REWARDED_AD_GROUP_ID) return Promise.resolve(false);
      return new Promise<boolean>((resolve) => {
        let settled = false;
        let earned = false;
        let cleanup: (() => void) | undefined;
        const finish = (value: boolean) => {
          if (settled) return;
          settled = true;
          this.adLoaded = false;
          this.adLoading = false;
          try {
            cleanup?.();
          } catch {
            /* noop */
          }
          resolve(value);
          // 다음 광고를 미리 로드해 둔다 (검수 가이드: 사전 로딩)
          window.setTimeout(() => this.ads.preload(), 800);
        };
        try {
          if (!showFullScreenAd.isSupported()) {
            finish(false);
            return;
          }
          cleanup = showFullScreenAd({
            options: { adGroupId: REWARDED_AD_GROUP_ID },
            onEvent: (event) => {
              if (event.type === 'userEarnedReward') earned = true;
              if (event.type === 'dismissed') finish(earned);
              if (event.type === 'failedToShow') finish(false);
            },
            onError: () => finish(false),
          });
        } catch {
          finish(false);
        }
      });
    },
  };

  leaderboard = {
    supported: this.isToss,
    submit: async (score: number): Promise<boolean> => {
      if (!this.isToss) return false;
      try {
        const result = await Game.setLeaderboardScore({ score: score.toFixed(0) });
        return result?.statusCode === 'SUCCESS';
      } catch {
        return false;
      }
    },
    open: async (): Promise<void> => {
      if (!this.isToss) return;
      try {
        await Game.openLeaderboard();
      } catch {
        /* 게임 앱이 아니거나 미지원 버전 */
      }
    },
  };

  async share(message: string): Promise<ShareResult> {
    if (this.isToss) {
      try {
        await Share.sendMessage({ message });
        return 'shared';
      } catch {
        return 'failed';
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: message });
        return 'shared';
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'canceled';
      }
    }
    try {
      await navigator.clipboard.writeText(message);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  haptic(kind: HapticKind): void {
    if (!this.isToss) {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const ms = kind === 'success' ? 18 : kind === 'error' ? [14, 40, 14] : 8;
        navigator.vibrate(ms);
      }
      return;
    }
    const type =
      kind === 'success'
        ? 'success'
        : kind === 'error'
          ? 'error'
          : kind === 'wiggle'
            ? 'wiggle'
            : 'tap';
    try {
      void Device.triggerHaptic({ type });
    } catch {
      /* 미지원 버전 */
    }
  }

  async close(): Promise<void> {
    if (!this.isToss) return;
    try {
      await Screen.close();
    } catch {
      /* noop */
    }
  }

  lockOrientation(): void {
    if (!this.isToss) return;
    try {
      if (Screen.setOrientation.isSupported()) {
        void Screen.setOrientation({ type: 'portrait' });
      }
    } catch {
      /* 미지원 버전 */
    }
  }

  onBack(handler: () => void): () => void {
    if (!this.isToss) return () => undefined;
    try {
      return graniteEvent.addEventListener('backEvent', { onEvent: handler });
    } catch {
      return () => undefined;
    }
  }

  safeArea(): { top: number; bottom: number } {
    if (!this.isToss) return { top: 0, bottom: 0 };
    try {
      const insets = SafeArea.get();
      return { top: insets.top ?? 0, bottom: insets.bottom ?? 0 };
    } catch {
      return { top: 0, bottom: 0 };
    }
  }
}

export const bridge: TossBridge = new Bridge();
export const FALLBACK_DEVICE_ID_KEY = FALLBACK_ID_KEY;
