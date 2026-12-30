import type { NoticeKind } from '../../types/notice'
import { useNexonMaintenanceStore } from '../nexon-maintenance/store'
import { emptyNoticeText, maintenanceNoticeText } from './notice-display'

/**
 * 보일 글이 없는 분류 · 목록의 문구를 내는 훅. 넥슨이 점검 중이면 점검이 끝나면 갱신된다고 말한다. 앱 공지는 우리 서버에서 받아서
 * 넥슨 점검과 상관없다.
 *
 * @param kinds 그 자리가 보이는 분류
 * @param label 분류 이름. 목록 화면의 제목과 같다
 * @example const emptyText = useEmptyNoticeText([section.kind], section.label)
 */
export function useEmptyNoticeText(kinds: readonly NoticeKind[], label: string): string {
  const maintenance = useNexonMaintenanceStore((state) => state.active)
  return maintenance && kinds.some((kind) => kind !== 'app') ? maintenanceNoticeText(label) : emptyNoticeText(label)
}
