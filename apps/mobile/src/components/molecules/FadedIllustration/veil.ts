/** 일러스트 위에 덮는 베일의 진하기 · 색 거르기 · 그라데이션 정지점. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */

/**
 * 그림을 눌러 위의 글자가 읽히게 하는 값 둘.
 *
 * `saturate(.85) brightness(.8)` + `opacity:.65` 를 옮긴 값이 맞는지는 **한 번
 * 확인하고 `docs/foundation/design-system.md` 에 적었다.** 원본 CSS 가 없어져 더
 * 갈릴 것이 없으므로 대조용 사본을 코드에 두지 않는다.
 */
export const VEIL_OPACITY = 0.65
export const VEIL_FILTER = [{ saturate: 0.85 }, { brightness: 0.8 }]

/**
 * 베일 그라데이션. 마스크가 1인 구간이 덧칠 0 이다.
 *
 * RN 에는 마스크가 없다. 대신 카드 표면색을 반대 알파로 덧칠하면 같은 색이 나온다(근사가
 * 아니다). 마스크 알파를 m 이라 할 때 `bg(1−0.65m) + art·0.65m` 와 `[bg(1−0.65) + art·0.65]`
 * 위에 알파 `1−m` 로 `bg` 를 얹은 것이 같은 식이다.
 *
 * 마지막 정지점 `1` 이 필요하다. `expo-linear-gradient` 가 정지점 사이만 보간해서 안 적으면
 * 끝점 뒤가 안 덮인다. 알파는 두 자리가 같고 갈리는 것은 정지점뿐이다.
 */
export const VEIL_ALPHAS = [0, 0, 1, 1]
export const VEIL_LOCATIONS = {
  card: [0, 0.38, 0.76, 1],
  hero: [0, 0.42, 0.82, 1],
} as const
