/**
 * 전신 칸. `character/basic` 이 주는 300×300 전신 룩에서 캐릭터가 서는 칸이다. 칸 밖도 자르지 않고 그린다.
 *
 * 통계 단상과 today 대표 캐릭터가 이 칸으로 크기와 자리를 맞춘다. 같은 캐릭터를 두 화면이 다른 크기로 세우면 다른 그림으로 보인다.
 */

/** 넥슨 그림(300×300)에서 캐릭터가 서는 칸. 발끝이 y≈201 이라 칸 바닥은 그 아래 3px 이다 */
export const FIGURE_SOURCE_SIZE = 300
export const FIGURE_BOX = { left: 92, top: 104, width: 116, height: 100 } as const
/** 흰 실루엣(180×180)에서 같은 크기로 서는 칸. 발끝이 y≈144 라 넥슨 그림과 같은 줄에 발이 닿는다 */
export const UNKNOWN_FIGURE_SIZE = 180
export const UNKNOWN_FIGURE_BOX = { left: 28.5, top: 47 } as const

/**
 * 칸을 `scale` 배로 줄여 세울 때 칸 크기의 상자 안에 절대 배치할 `<Image>` 의 크기 · 오프셋.
 *
 * 뒤집으면 칸 가운데를 축으로 좌우를 바꾼다. 뒤집기는 그림 가운데를 축으로 돌아서, 칸이 그림 가운데에서 비켜 있는 흰 실루엣은
 * 그만큼 옮겨야 발이 같은 자리에 선다. 칸 폭은 두 그림이 같다.
 * @param scale 칸 폭 대비 화면 폭의 배수
 * @param known 넥슨 그림이면 참, 흰 실루엣이면 거짓
 * @param mirrored 좌우를 뒤집을지
 */
export function figureCropStyle(
  scale: number,
  known: boolean,
  mirrored = false,
): { width: number; height: number; left: number; top: number; transform?: { scaleX: number }[] } {
  const size = known ? FIGURE_SOURCE_SIZE : UNKNOWN_FIGURE_SIZE
  const box = known ? FIGURE_BOX : UNKNOWN_FIGURE_BOX
  const crop = { width: size * scale, height: size * scale, top: -box.top * scale }
  if (!mirrored) return { ...crop, left: -box.left * scale }
  return { ...crop, left: -(size - box.left - FIGURE_BOX.width) * scale, transform: [{ scaleX: -1 }] }
}
