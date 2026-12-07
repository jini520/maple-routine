/**
 * 유틸리티 도구의 이름 · 카드 설명 · 카드 색. 앱 유틸리티 탭과 웹의 유틸리티 카드가 같은 카드를 그린다.
 *
 * 한 벌만 두는 이유: 앱과 웹이 각자 적으면 한쪽만 고친 날 같은 도구가 두 플랫폼에서 다른 카드로 보인다.
 * 그림은 플랫폼마다 불러오는 방법이 달라 각자 둔다.
 */

/** 드롭 시세 지수 도구. 지수 이름이 곧 도구 이름 */
export const MASPI_TOOL_NAME = 'MASPI'
export const ITEM_SPLIT_TOOL_NAME = '판매 분배금 계산기'
export const BOSS_PROFIT_CALCULATOR_TOOL_NAME = '주간 보스 수입 계산기'

/** 밝게 카드의 색. 바탕은 왼쪽 위가 밝은 선형 그라데이션이고, 오른쪽 위에 흰 빛을 얹는다 */
export interface ToolCardLightPalette {
  /** 바탕 그라데이션. 왼쪽 위 → 오른쪽 아래 */
  readonly backdrop: readonly [string, string]
  /** 이름. 바탕과 같은 계열의 진한 색이고, 설명은 이 색의 `TOOL_CARD_LIGHT_DESCRIPTION_OPACITY` */
  readonly ink: string
}

/** 어둡게 카드의 색. 바탕은 가운데가 밝은 방사 그라데이션이고 빛은 없다 */
export interface ToolCardDarkPalette {
  /** 바탕 그라데이션. 가운데 → 가장자리, 정지점은 `TOOL_CARD_DARK_STOPS` */
  readonly backdrop: readonly [string, string, string, string]
  /** 이름. 바탕과 같은 계열의 연한 색 */
  readonly ink: string
  /** 설명. 흐리게 하면 어두운 바탕에 묻혀 따로 고른 색 */
  readonly description: string
}

export interface ToolCard {
  readonly name: string
  /** 베타 기능이면 이름 오른쪽에 `beta` 배지 */
  readonly beta: boolean
  readonly light: ToolCardLightPalette
  readonly dark: ToolCardDarkPalette
  /** 줄마다 하나. 줄은 여기서만 바뀐다 */
  readonly description: readonly [string, string]
}

/** 어둡게 바탕 그라데이션의 정지점(%) */
export const TOOL_CARD_DARK_STOPS = [0, 22, 50, 100] as const

/** 밝게에서 설명 글자의 불투명도 */
export const TOOL_CARD_LIGHT_DESCRIPTION_OPACITY = 0.72

/** 도구별 카드. 색은 앱 테마가 아니라 밝게 · 어둡게만 따른다. 그림의 색이 정해져 있어 테마 색을 따르면 그림과 바탕이 어긋난다 */
export const TOOL_CARDS = {
  // 그림의 보라 막대 · 분홍 선과 겹치지 않는 청록이다.
  maspi: {
    name: MASPI_TOOL_NAME,
    beta: true,
    light: { backdrop: ['#F2FBF9', '#D5F2EC'], ink: '#0E5E52' },
    dark: { backdrop: ['#365E57', '#22453F', '#183833', '#102522'], ink: '#9FE3D5', description: '#7CB5AA' },
    description: ['드롭 아이템 시세와', 'MASPI 지수를 매일 확인해요'],
  },
  itemSplit: {
    name: ITEM_SPLIT_TOOL_NAME,
    beta: false,
    light: { backdrop: ['#F6F2FF', '#E3DAFC'], ink: '#4A3A9A' },
    dark: { backdrop: ['#50496F', '#383154', '#2B2546', '#1E1A30'], ink: '#D2C7FF', description: '#A69DCD' },
    description: ['수수료를 떼고도 똑같이 나누려면', '얼마를 보낼지 알려 줘요'],
  },
  // 몬스터도 보라라 계산기 카드와 갈리도록 왕관의 금빛이다.
  bossProfit: {
    name: BOSS_PROFIT_CALCULATOR_TOOL_NAME,
    beta: false,
    light: { backdrop: ['#FFF9EA', '#FFEFC7'], ink: '#7A5300' },
    dark: { backdrop: ['#635430', '#493D1F', '#3B3016', '#2A2210'], ink: '#F3D58A', description: '#C2A96C' },
    description: ['캐릭터마다 보스를 골라', '한 주 수입을 미리 따져 봐요'],
  },
} as const satisfies Record<string, ToolCard>

export type ToolCardId = keyof typeof TOOL_CARDS
