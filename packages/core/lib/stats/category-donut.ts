/**
 * 수입 내역 · 지출 내역의 반원 도넛 배치. 조각의 각도와 글자 자리를 낸다. 앱 카드와 웹 카드가 같은 배치로 그린다.
 *
 * 넓은 조각은 글자를 안에, 좁은 조각은 반원 오른쪽에 선으로 이어 적는다. 크기는 설계 좌표에 배율 하나를 곱해 정한다.
 */
import { semiDonutSpans, type SemiDonutSpan } from '../today/semi-donut'

/** 설계 좌표. 폭 300 기준이고 그릴 크기에 맞춰 배율을 곱한다 */
export const CATEGORY_DONUT_BASE = { width: 300, cx: 116, cy: 122, outer: 108, inner: 52 } as const
/** 조각 모서리의 둥근 정도. 조각을 이만큼 안으로 줄이고 같은 색 선으로 두르면 모서리가 둥글어진다 */
export const CATEGORY_DONUT_CORNER = 8
/** 조각 사이 틈(px) */
const SLICE_GAP = 3
/** 안에 적을 수 있는 가장 좁은 조각(라디안) */
const INSIDE_MIN_SPAN = 0.62
/** 바깥 라벨(두 줄) 사이 간격과 높이. 글자는 그림 배율을 안 따라 커지므로 설계 좌표가 아니라 px 이다 */
const LABEL_GAP = 32
const LABEL_HEIGHT = 30
/** 바깥 라벨 상자의 위끝과 이음선 끝 사이. 이음선이 라벨 첫 줄 가운데에 닿는다 */
const LABEL_TOP = 14

/** 배율로 정한 그림 자리 */
export interface CategoryDonutBox {
  readonly cx: number
  /** 반원의 바닥(수평선) 높이 */
  readonly cy: number
  readonly outer: number
  readonly inner: number
  /** 그림 높이. 둥근 모서리 선이 수평선 아래로 나오는 몫까지 든다 */
  readonly height: number
  /** 바깥 라벨이 서는 x */
  readonly labelX: number
}

/**
 * 배율 하나로 정한 그림 자리. 앱과 웹 모두 카드 폭에서 배율을 내고, 웹은 정한 그림 높이의 배율에서 멈춘다.
 *
 * @param scale 설계 좌표(`CATEGORY_DONUT_BASE`)에 곱할 배율
 */
export function categoryDonutBox(scale: number): CategoryDonutBox {
  const cx = CATEGORY_DONUT_BASE.cx * scale
  const cy = CATEGORY_DONUT_BASE.cy * scale
  const outer = CATEGORY_DONUT_BASE.outer * scale
  return {
    cx,
    cy,
    outer,
    inner: CATEGORY_DONUT_BASE.inner * scale,
    height: cy + CATEGORY_DONUT_CORNER + 2,
    labelX: cx + outer + 14 * scale,
  }
}

/** 그 높이의 그림이 되는 배율. 웹 카드는 줄 높이를 지키려고 그림의 가장 큰 높이를 정해 둔다 */
export function categoryDonutScaleForHeight(height: number): number {
  return (height - CATEGORY_DONUT_CORNER - 2) / CATEGORY_DONUT_BASE.cy
}

export interface DonutSlicePart<T> extends SemiDonutSpan {
  readonly slice: T
  /** 조각 가운데 각 · 조각 폭(라디안) */
  readonly mid: number
  readonly span: number
}

/** 안에 글자를 적는 조각. 글자 상자의 가운데 자리다 */
export interface InsideLabel<T> extends DonutSlicePart<T> {
  readonly x: number
  readonly y: number
}

/** 반원 오른쪽에 글자를 적는 조각 */
export interface OutsideLabel<T> extends DonutSlicePart<T> {
  /** 글자 상자의 왼쪽 위 */
  readonly left: number
  readonly top: number
  /** 조각 바깥 끝에서 글자 앞까지 잇는 선(`points` 꼴) */
  readonly leader: string
}

/**
 * 조각의 각도와 글자 자리. 좁은 조각의 라벨은 반원 오른쪽에 조각 높이로 세우고, 겹치면 아래로 민 뒤 바닥을 넘으면 통째로 올린다.
 *
 * @param slices 왼쪽에서 오른쪽 차례의 조각
 */
export function categoryDonutLayout<T extends { readonly meso: number }>(
  slices: readonly T[],
  box: CategoryDonutBox,
): { drawn: DonutSlicePart<T>[]; inside: InsideLabel<T>[]; outside: OutsideLabel<T>[] } {
  const spans = semiDonutSpans(
    slices.map((slice) => slice.meso),
    { innerEdge: box.inner, corner: CATEGORY_DONUT_CORNER, gap: SLICE_GAP },
  )
  const drawn: DonutSlicePart<T>[] = slices.map((slice, index) => {
    const { from, to, cut, corner } = spans[index]
    return { slice, from, to, cut, corner, mid: (from + to) / 2, span: to - from }
  })

  const radius = (box.outer + box.inner) / 2
  const inside = drawn
    .filter((part) => part.span >= INSIDE_MIN_SPAN)
    .map((part) => ({ ...part, x: box.cx + radius * Math.sin(part.mid), y: box.cy - radius * Math.cos(part.mid) }))

  const placed = drawn
    .filter((part) => part.span < INSIDE_MIN_SPAN)
    .map((part) => {
      const x0 = box.cx + (box.outer + 1) * Math.sin(part.mid)
      const y0 = box.cy - (box.outer + 1) * Math.cos(part.mid)
      return { part, x0, y0, y: y0 + 4 }
    })
    .sort((left, right) => left.y - right.y)
  for (let index = 1; index < placed.length; index += 1) {
    if (placed[index].y - placed[index - 1].y < LABEL_GAP) placed[index].y = placed[index - 1].y + LABEL_GAP
  }
  const overflow = placed.length > 0 ? placed[placed.length - 1].y + LABEL_HEIGHT / 2 - box.height : 0
  if (overflow > 0) for (const label of placed) label.y -= overflow

  const outside = placed.map(({ part, x0, y0, y }) => ({
    ...part,
    left: box.labelX,
    top: y - LABEL_TOP,
    leader: `${x0},${y0} ${box.labelX - 6},${y - 4} ${box.labelX - 2},${y - 4}`,
  }))
  return { drawn, inside, outside }
}
