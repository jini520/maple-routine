/** 등록 시트의 태블릿 배치. 앱과 디자인 시스템의 브라우저 판이 함께 읽는다 */

/**
 * 날짜나 요일 타일 오른쪽에 서는 시작 · 종료의 폭. 요일 타일 옆은 위아래로 쌓아 한 타일 폭이고, 날짜 타일 옆은 둘을 나란히 놓는 폭이다.
 *
 * @param byWeekday 날짜 대신 요일을 고르는가
 */
export function timeColumnWidthPx(byWeekday: boolean): number {
  return byWeekday ? 200 : 300
}
