/**
 * 캐릭터 이름을 나누려고 기기에서 잰 글자 폭. 앱이 켜져 있는 동안 기억해서, 한 번 잰 이름은 다른 카드에서 다시 재지 않는다.
 */

/** `글자 클래스 + 글자 크기 배수 + 글자` → 잰 폭. 두께나 크기가 바뀌면 폭도 바뀌어 클래스와 배수를 열쇠에 넣는다 */
export const measuredWidths = new Map<string, number>()

export function widthKeyOf(className: string, scale: number, text: string): string {
  return `${className}\n${scale}\n${text}`
}

/** 테스트 격리용 */
export function __resetNameWidthsForTest(): void {
  measuredWidths.clear()
}
