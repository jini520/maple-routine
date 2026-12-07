// 웹 Tailwind v4 의 글자 계단. 나머지 테마(색 · 글꼴)는 `src/app/globals.css` 의 `@theme` 에 CSS 로 적고, 이 파일은 그 CSS 가
// `@config` 로 읽는다.
//
// 글자 크기와 굵기만 여기 두는 이유: 앱과 같은 표(`packages/tokens/typography.cjs`)를 값 그대로 읽으려는 것이다. CSS 에 옮겨 적으면
// 표가 바뀔 때 웹만 옛 계단으로 남는다. `extend` 가 아니라 교체라서 Tailwind 기본 계단(`text-4xl` · `font-light` 등)은 생기지 않는다.
//
// `3xl` 은 웹에만 있는 크기다. 비로그인 홈의 큰 제목에만 쓴다. 앱 표에 넣으면 쓸 곳이 없는 앱 화면에서도 고를 수 있게 된다.
const { fontSize, fontWeight } = require('@maple-routine/tokens/typography.cjs')

module.exports = { theme: { fontSize: { ...fontSize, '3xl': ['32px', { lineHeight: '38px' }] }, fontWeight } }
