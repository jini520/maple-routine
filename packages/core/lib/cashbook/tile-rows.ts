/**
 * 항목 격자의 묶음을 줄로 묶는 함수. 앱 시트와 웹 창의 격자가 같은 줄을 세운다.
 *
 * 한 묶음이 한 줄을 통째로 쓰면 타일이 하나뿐인 묶음도 이름 줄과 타일 줄로 두 줄을 먹어, 앱 시트의 높이 상한과 웹 창의 굳힌 높이 안에서
 * 목록이 길어진다. 그래서 잇달아 오는 타일 하나짜리 묶음 둘을 한 줄에 세운다. 이름이 아니라 타일 개수로 판정해 묶음 이름이 바뀌어도
 * 규칙이 그대로다.
 *
 * 셋이 잇달아도 둘 + 하나다. 격자가 반폭 2열이라 한 줄에 셋을 세울 자리가 없다.
 */
export function rowsOfGroups<T extends { choices: readonly unknown[] }>(
  groups: readonly T[],
): T[][] {
  const rows: T[][] = []
  for (let i = 0; i < groups.length; i += 1) {
    const here = groups[i]!
    const next = groups[i + 1]
    if (here.choices.length === 1 && next !== undefined && next.choices.length === 1) {
      rows.push([here, next])
      i += 1
      continue
    }
    rows.push([here])
  }
  return rows
}
