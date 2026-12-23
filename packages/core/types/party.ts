import type { PartyAppointmentBoss } from './party-appointment'

/** 매주 가지만 요일과 시각을 주마다 정하는 파티. 정한 주는 이 파티를 가리키는 한 번만 스케줄(`PartyAppointment.partyId`)이다 */
export interface Party {
  id: string
  /** 1개 이상. 도는 차례대로 */
  bosses: PartyAppointmentBoss[]
  /** 몇 분 전에 알릴지. `null` 은 알림 없음, 0 은 정각 */
  leadMinutes: number | null
  /** 메모. 없으면 칸째 없다 */
  memo?: string
}
