/**
 * 알림을 눌러 열 약속. 앱 위에서 받은 탭을 들고 있다가 약속 화면이 그 회차의 상세를 열면 비운다.
 */
import { create } from 'zustand'

import { resetWeekStartOf } from '../../lib/calendar'
import type { NotificationData } from '../../native/notifications'
import type { PartyAppointment, PartyAppointmentOccurrence } from '../../types/party-appointment'
import { PARTY_NOTIFICATION_KIND } from './notification'
import { occurrencesInWeek } from './occurrences'

export interface PartyAppointmentOpenRequest {
  appointmentId: string
  /** 회차 날짜 KST `YYYY-MM-DD` */
  dateKey: string
}

/** 파티 약속 알림의 `data` 면 열 회차. 아니면 `null` */
export function parsePartyNotificationData(data: NotificationData): PartyAppointmentOpenRequest | null {
  const { kind, appointmentId, dateKey } = data
  if (kind !== PARTY_NOTIFICATION_KIND || appointmentId === undefined || dateKey === undefined) return null
  return { appointmentId, dateKey }
}

/**
 * 그 회차가 든 리셋 주와 회차. 약속을 지웠거나 그 회차가 없으면 회차는 `undefined` 이고 주만 연다.
 */
export function findNotifiedOccurrence(
  appointments: readonly PartyAppointment[],
  request: PartyAppointmentOpenRequest,
): { weekStart: string; occurrence: PartyAppointmentOccurrence | undefined } {
  const weekStart = resetWeekStartOf(request.dateKey)
  const occurrence = occurrencesInWeek(appointments, weekStart).find(
    (item) => item.appointment.id === request.appointmentId && item.dateKey === request.dateKey,
  )
  return { weekStart, occurrence }
}

/** 새 스케줄의 종류. 파티 스케줄 탭 ＋ 메뉴의 `매주 반복` · `한 번만` 이다 */
export type PartyAppointmentCreateKind = 'weekly' | 'once'

interface PartyAppointmentOpenState {
  request: PartyAppointmentOpenRequest | null
  /** 열 새 스케줄 시트의 종류. today 위젯이 회차가 없을 때 남긴다 */
  create: PartyAppointmentCreateKind | null
  /** 이번 주 시간 정하기를 열 파티의 id. 웹 today 위젯의 시간 미정인 파티 줄이 남긴다 */
  partyTime: string | null
  open: (request: PartyAppointmentOpenRequest) => void
  openCreate: (kind: PartyAppointmentCreateKind) => void
  openPartyTime: (partyId: string) => void
  clear: () => void
}

export const usePartyAppointmentOpenStore = create<PartyAppointmentOpenState>((set) => ({
  request: null,
  create: null,
  partyTime: null,
  open: (request) => set({ request }),
  openCreate: (kind) => set({ create: kind }),
  openPartyTime: (partyId) => set({ partyTime: partyId }),
  clear: () => set({ request: null, create: null, partyTime: null }),
}))
