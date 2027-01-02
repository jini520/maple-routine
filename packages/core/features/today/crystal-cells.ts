/**
 * 결정석 위젯의 칸을 줄로 나누는 함수. 메이플 ID 마다 칸 하나이고, 차례는 늘 받은 차례(넥슨 계정 차례)다.
 *
 * 앱 위젯과 웹 위젯이 함께 쓴다.
 */
import type { CrystalMapleIdView } from './view-model'

/** 한도 줄이 둘 이상이라 링을 옆으로 나란히 두는 칸인가 */
function hasManyLines(group: CrystalMapleIdView): boolean {
  return group.lines.length >= 2
}

/**
 * 폰 폭의 줄. 한도 줄이 하나인 칸이 잇달아 오면 둘씩 한 줄에 놓고, 나머지는 칸 하나가 한 줄을 다 쓴다.
 *
 * @example crystalCellRows(data.crystalLimits).map((row) => row.map((group) => group.name)) // [['주계정'], ['부계정']]
 */
export function crystalCellRows(groups: readonly CrystalMapleIdView[]): CrystalMapleIdView[][] {
  const rows: CrystalMapleIdView[][] = []
  for (const group of groups) {
    const last = rows.at(-1)
    if (last?.length === 1 && !hasManyLines(last[0]) && !hasManyLines(group)) last.push(group)
    else rows.push([group])
  }
  return rows
}

/**
 * 중간 폭과 메이플 ID 가 하나일 때의 줄. 칸을 같은 폭으로 늘어놓는다.
 *
 * 한 줄에 셋까지다. 한도 줄이 둘인 칸이 하나라도 있으면 둘까지다. 셋이면 칸 폭이 240 안팎이라 링 둘 옆의 `N개 남음` 이 잘린다.
 * @returns `columns` 는 한 줄의 칸 수. 마지막 줄이 모자라면 빈 칸으로 채워야 칸의 폭이 줄마다 같다
 */
export function crystalMidRows(groups: readonly CrystalMapleIdView[]): { columns: number; rows: CrystalMapleIdView[][] } {
  const columns = Math.min(groups.length, groups.some(hasManyLines) ? 2 : 3)
  const rows = Array.from({ length: Math.ceil(groups.length / columns) }, (_, row) => groups.slice(row * columns, (row + 1) * columns))
  return { columns, rows }
}
