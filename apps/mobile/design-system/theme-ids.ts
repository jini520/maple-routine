import type { ThemeName } from '../src/types/theme'

/**
 * 앱 테마의 아티팩트 테마 id. 아티팩트는 ASCII 이름만 받아 붙인 이름이다. 혼테일 · 검은마법사는 배경 그림 파일 이름을 따른다.
 * 토큰 스크립트(`app-tokens.ts`)와 브라우저 판의 테마 훅(`theme.ts`)이 함께 읽는다. 둘이 갈리면 카드가 고른 테마와 다른 테마의 값을 그린다
 */
export const THEME_IDS: Record<ThemeName, string> = {
  머쉬맘: 'mushmom',
  혼테일: 'hontail',
  레테: 'lete',
  렌: 'ren',
  엔젤릭버스터: 'angelicbuster',
  검은마법사: 'blackmage',
}
