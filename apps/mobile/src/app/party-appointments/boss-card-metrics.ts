/**
 * 시트 보스 목록의 캐릭터 카드 치수. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값
 */
import { bossRingBox } from '../../components/organisms/BossRingPortrait/boss-ring-box'
import { CHARACTER_LABEL_WIDTH } from '../../components/organisms/CharacterGroupLabel/label-metrics'

/** 고리 안 보스 초상의 지름 */
export const PORTRAIT_SIZE = 32
/** 난이도 배지 글자 배수의 상한. 넘으면 옆 고리의 배지와 겹친다 */
export const BADGE_MAX_SCALE = 1.1
/** 고리 사이이자 고리 줄 사이 */
export const RING_GAP = 6
/** 한 줄에 둘을 놓을 때 두 카드 사이이자 카드 줄 사이 */
export const CARD_GAP = 8
/** 얼굴 열과 고리 사이 */
export const LABEL_GAP = 10
export const CARD_PADDING = { paddingHorizontal: 10, paddingVertical: 8 }
/** 보이는 `✕`(18) 둘레로 더 누를 수 있는 폭 */
export const REMOVE_HIT_SLOP = 8

/**
 * 줄바꿈 상자 안에서 카드 자리가 바라는 폭. 고리를 모두 한 줄에 놓는 카드 폭에, 자리가 좌우에 반씩 두는 카드 사이 간격을 더한 값이다.
 *
 * 자리의 폭이 반 폭과 한 줄 사이로 묶여서, 이웃한 두 카드가 모두 반 폭에 들 때만 한 줄에 둘이 선다.
 *
 * @example bossCardSlotWidth(1) // 122
 */
export function bossCardSlotWidth(bossCount: number): number {
  const rings = bossCount * bossRingBox(PORTRAIT_SIZE).width + Math.max(bossCount - 1, 0) * RING_GAP
  return CARD_PADDING.paddingHorizontal * 2 + CHARACTER_LABEL_WIDTH + LABEL_GAP + rings + CARD_GAP
}
