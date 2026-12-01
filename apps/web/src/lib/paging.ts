/**
 * 한 쪽에 `perPage` 개씩 놓는 쪽 넘기기.
 */

/** 쪽 수. 하나도 없어도 한 쪽이다 */
export function pageCountOf(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(total / perPage))
}

/** 있는 쪽으로 좁힌 쪽 번호. 목록이 줄어 지금 쪽이 사라지면 마지막 쪽이다 */
export function clampPage(page: number, total: number, perPage: number): number {
  return Math.min(Math.max(0, page), pageCountOf(total, perPage) - 1)
}

/** 그 쪽에 놓을 것 */
export function pageItems<T>(items: readonly T[], page: number, perPage: number): T[] {
  const start = clampPage(page, items.length, perPage) * perPage
  return items.slice(start, start + perPage)
}
