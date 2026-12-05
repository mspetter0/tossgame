/**
 * 보상 지면(실수 방어 쉴드 · 15초 보너스 타임)의 안내 방식을 정한다.
 * ------------------------------------------------------------------
 * - 토스 + 광고 그룹 ID  → 실제 리워드 광고 (문구: "광고 보면")
 * - 토스 + 광고 미설정   → 안내 토스트만
 * - 설치형 앱(MSIX·PWA)  → 광고 지면이 없으므로 **바로 지급** (문구: "누르면")
 * - 브라우저 미리보기    → 광고 흐름을 보여 주는 3초 시뮬레이션
 *
 * 스토어에 나가는 설치형 앱에서 "웹 미리보기 · 광고 시뮬레이션" 화면이나
 * "광고 보면 1회 방어" 문구가 보이지 않게 하려는 구분이다.
 */
import { bridge } from '../toss/sdkAdapter';
import { isInstalledApp } from './pwa';

export function rewardNeedsAd(): boolean {
  if (bridge.ads.supported) return true;
  if (bridge.isToss) return true;
  return !isInstalledApp();
}

/** 브라우저 미리보기에서만 3초 시뮬레이션을 보여 준다 */
export function rewardIsSimulated(): boolean {
  return !bridge.isToss && !bridge.ads.supported && !isInstalledApp();
}

/** 설치형 앱처럼 광고 없이 바로 지급하는 모드 */
export function rewardIsFree(): boolean {
  return !bridge.isToss && !bridge.ads.supported && isInstalledApp();
}
