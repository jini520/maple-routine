import type { CacheDataCounts, CacheDataGroupId, CacheDataSelection } from '../../storage/cache-data'

/** 데이터 삭제의 칸 하나. `count` 가 없으면 건수를 설명 줄에 쓴 칸이다 */
export interface CacheDataGroupView {
  readonly id: CacheDataGroupId
  readonly label: string
  readonly count?: string
  readonly detail: string
}

/** 데이터 삭제를 열 때의 선택. 열고 바로 누른 한 번에 아무것도 지워지지 않게 하나도 고르지 않는다 */
export const NO_CACHE_DATA_SELECTED: CacheDataSelection = { manual: false, boss: false, cashbook: false, enhancement: false, cache: false }

function n(value: number | undefined): string {
  return value === undefined ? '-' : value.toLocaleString()
}

/**
 * 데이터 삭제의 칸 다섯. 앱 확인 창과 웹 창이 같이 쓴다. 사용자가 정한 문구라 고칠 때는 사용자 확인을 받는다.
 *
 * 문구는 `storage/cache-data.ts` 가 지우는 범위와 맞아야 한다. 어긋나면 사용자가 잘못된 정보 위에서 되돌릴 수 없는 삭제를 승인한다.
 *
 * @param counts 그룹마다 지울 건수. 세기 전이면 `null` 이고 숫자 자리에 `-` 를 둔다
 */
export function cacheDataGroupsOf(counts: CacheDataCounts | null): CacheDataGroupView[] {
  const c = counts ?? undefined
  return [
    { id: 'manual', label: '수동 선택 항목', count: `${n(c?.manualCharacters)}캐릭터`, detail: '추적 항목·분배 설정·자동 입력 등' },
    // 건수를 설명 줄에 쓰므로 오른쪽에 다시 적지 않는다.
    { id: 'boss', label: '보스 처치·드롭 아이템 기록', detail: `보스 처치 ${n(c?.bossClears)}건·드롭 아이템 ${n(c?.bossDrops)}건 포함` },
    { id: 'cashbook', label: '가계부', count: `${n(c?.cashbookEntries)}건`, detail: '직접 작성한 수입·지출 기록' },
    { id: 'enhancement', label: '강화', count: `${n(c?.enhancementDays)}일치`, detail: '큐브·스타포스·잠재능력 재설정 비용' },
    { id: 'cache', label: '캐시', count: `${n(c?.cacheEntries)}건`, detail: '스케줄·캐릭터 정보·공지 등 조회 결과' },
  ]
}

/** 데이터 삭제 창 아래의 경고 한 줄. 칸마다 달면 창이 길어져 버튼 위 한 줄로 모았다 */
export const CACHE_DATA_CLEAR_WARNING =
  '직접 입력한 데이터는 복구할 수 없고 보스 처치 기록은 2주, 강화 기록은 18개월까지 재조회 할 수 있습니다.'
