/**
 * 보스 난이도 배지의 색. 앱의 `Badge` 와 웹의 `DifficultyBadge` 가 같은 값을 읽는다.
 *
 * 색만 둔다. 그리는 부품은 앱(`react-native`)과 웹(CSS)이 따로다. 값을 한 곳에 두어야 한쪽만 고쳐 두 화면의 난이도 색이 갈리지 않는다.
 * 테마와 상관없이 같은 색이다. 게임의 난이도 배지 색이라 라이트 · 다크에서 바꾸지 않는다.
 */

export type DifficultyBadgeKey = 'easy' | 'normal' | 'hard' | 'chaos' | 'extreme'

export interface DifficultyBadgeColors {
  /** 위에서 아래로 흐르는 두 색 */
  readonly gradient: readonly [string, string]
  /** 테두리 색. 그라디언트보다 밝게 둬 상자 경계를 세운다 */
  readonly border: string
  /** 테두리 폭. 익스트림만 1.5 다 */
  readonly borderWidth: number
  readonly ink: string
  /** 글자 그림자 색. 아래로 1 내리고 1 흐린다. 어두운 바탕의 카오스 · 익스트림은 없다 */
  readonly shadow: string | null
}

export const DIFFICULTY_BADGE_COLORS: Readonly<Record<DifficultyBadgeKey, DifficultyBadgeColors>> = {
  easy: { gradient: ['#aab4bc', '#7d8891'], border: '#67717a', borderWidth: 1, ink: '#f5f6f7', shadow: 'rgba(0,0,0,0.3)' },
  normal: { gradient: ['#5cc2dd', '#2b93b0'], border: '#1f7690', borderWidth: 1, ink: '#ffffff', shadow: 'rgba(0,0,0,0.25)' },
  hard: { gradient: ['#e784a6', '#c04b74'], border: '#9c3a5c', borderWidth: 1, ink: '#ffffff', shadow: 'rgba(0,0,0,0.25)' },
  chaos: { gradient: ['#3c3c3c', '#221f1f'], border: '#caa87f', borderWidth: 1, ink: '#f0d8b8', shadow: null },
  extreme: { gradient: ['#3c3c3c', '#1c1414'], border: '#ef5d78', borderWidth: 1.5, ink: '#f4794f', shadow: null },
}
