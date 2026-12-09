/** 드롭다운 칸의 상자와 목록 자리. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는다 */

/** 트리거와 목록 사이. 목록은 트리거를 덮지 않고 그 아래에 뜬다 */
export const LIST_GAP_PX = 6

/**
 * 닫힌 줄의 상자. 흰 카드색(`surface`) 바탕 · 반경 12 이고 테두리가 없다. 자리마다 내용이 달라도
 * (라벨–값 · 배지 사슬 · 캐릭터 줄) 상자는 이것 하나다. `tall` 은 48 높이다.
 */
export function triggerBoxClass(tall: boolean): string {
  return `${tall ? 'min-h-12' : 'min-h-10'} flex-row items-center gap-2.5 rounded-xl bg-surface px-3 py-2`
}
