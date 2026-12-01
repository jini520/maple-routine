// 웹 Tailwind v4 의 글자 계단. 나머지 테마(색 · 글꼴)는 `src/app/globals.css` 의 `@theme` 에 CSS 로 적고, 이 파일은 그 CSS 가
// `@config` 로 읽는다.
//
// 글자 크기와 굵기만 여기 두는 이유: 앱과 같은 표(`packages/tokens/typography.cjs`)를 값 그대로 읽으려는 것이다. CSS 에 옮겨 적으면
// 표가 바뀔 때 웹만 옛 계단으로 남는다. `extend` 가 아니라 교체라서 Tailwind 기본 계단(`text-4xl` · `font-light` 등)은 생기지 않는다.
const { fontSize, fontWeight } = require('@maple-routine/tokens/typography.cjs')

module.exports = { theme: { fontSize, fontWeight } }
