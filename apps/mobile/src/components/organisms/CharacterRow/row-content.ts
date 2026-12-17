/** 캐릭터 한 줄의 상자 클래스와 2줄 글자. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는다 */

// 카드 안의 칸이라 테두리 없이 `card-inset` 으로 칠한다. 카드 바탕은 캐릭터 관리 본문이 격자 뒤에 따로 깐다.
export const ROW_CLASS = 'flex-row items-center gap-2 rounded-[10px] bg-card-inset py-1 pl-2 pr-1'

/** 2줄에 설 글자. 아무것도 모르면 `null` 이고, 그때 그 줄은 아예 그려지지 않는다. */
export function captionText(level: number | null, jobClass: string | undefined): string | null {
  const parts = [level !== null ? `Lv.${level}` : null, jobClass ?? null].filter(
    (part): part is string => part !== null,
  )
  return parts.length === 0 ? null : parts.join(' ')
}
