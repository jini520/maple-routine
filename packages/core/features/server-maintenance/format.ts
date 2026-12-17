const KST_OFFSET_MS = 9 * 60 * 60 * 1000

/**
 * 점검 잠금 창의 종료 예정 시각. `12월 2일 06:00` 꼴의 한국 시각이고, 기기 · 브라우저의 시간대를 읽지 않는다.
 *
 * @example formatMaintenanceUntil(until)
 */
export function formatMaintenanceUntil(until: number): string {
  const kst = new Date(until + KST_OFFSET_MS)
  const hours = String(kst.getUTCHours()).padStart(2, '0')
  const minutes = String(kst.getUTCMinutes()).padStart(2, '0')
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 ${hours}:${minutes}`
}
