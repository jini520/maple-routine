/**
 * 파티 약속 목록을 드는 쿼리. 화면은 `usePartyAppointments` 로 보고, 바꿀 때는 `savePartyAppointments` 로 저장소와 캐시를
 * 함께 바꾼다. 다른 기기에서 고친 약속은 동기화가 받아 저장소에 넣은 뒤 이 쿼리를 무효로 한다.
 *
 * 화면이 보는 목록은 숨은 메이플 ID 의 캐릭터의 보스를 뺀 것이고, 저장은 기기에 저장된 그대로의 목록(`stored`)으로 한다.
 */
import { queryOptions, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { getParties, setParties } from '../../storage/parties'
import { getPartyAppointments, setPartyAppointments } from '../../storage/party-appointments'
import type { Party } from '../../types/party'
import type { PartyAppointment } from '../../types/party-appointment'
import { requestNotificationReconcile } from '../local-notifications/run'
import { loadHiddenMapleIds, NO_HIDDEN_MAPLE_IDS } from '../maple-id/inactive'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { hiddenOcidOf, visibleAppointments, visibleParties, type HiddenOcid } from './hidden-bosses'
import type { PartyBook } from './parties'

export const partyAppointmentsOptions = queryOptions<PartyAppointment[]>({
  queryKey: queryKeys.partyAppointments(),
  queryFn: () => getPartyAppointments(),
  staleTime: Number.POSITIVE_INFINITY,
})

export const partiesOptions = queryOptions<Party[]>({
  queryKey: queryKeys.parties(),
  queryFn: () => getParties(),
  staleTime: Number.POSITIVE_INFINITY,
})

/** 추적 목록이 바뀌거나, 키를 등록 · 변경 · 삭제하거나 무효 표시가 붙으면(`auth_methods`), 캐릭터의 계정을 새로 보면 다시 읽는다. */
export const hiddenMapleIdsOptions = queryOptions({
  queryKey: queryKeys.hiddenMapleIds(),
  queryFn: loadHiddenMapleIds,
  staleTime: Number.POSITIVE_INFINITY,
  meta: { tables: ['auth_methods'], dependsOn: ['schedule-round', 'tracked-ocids'] },
})

const EMPTY: PartyAppointment[] = []
const NO_PARTIES: Party[] = []

export interface PartyAppointments {
  /** 화면이 보는 목록. 숨은 보스를 뺐다 */
  appointments: PartyAppointment[]
  /** 기기에 저장된 그대로의 목록. 저장은 이것으로 한다 */
  stored: PartyAppointment[]
  /** 숨길 캐릭터인가 */
  hidden: HiddenOcid
  /** 저장소를 한 번이라도 읽었나. 읽기 전의 빈 목록을 `약속 없음` 으로 그리지 않게. */
  loaded: boolean
}

export function usePartyAppointments(): PartyAppointments {
  const { data } = useQuery(partyAppointmentsOptions)
  const { data: scope } = useQuery(hiddenMapleIdsOptions)
  const hidden = useMemo(() => hiddenOcidOf(scope ?? NO_HIDDEN_MAPLE_IDS), [scope])
  const stored = data ?? EMPTY
  const appointments = useMemo(() => visibleAppointments(stored, hidden), [stored, hidden])
  return { appointments, stored, hidden, loaded: data !== undefined }
}

export interface Parties {
  /** 화면이 보는 파티. 숨은 보스를 뺐고, 보스가 모두 숨은 파티는 없다 */
  parties: Party[]
  /** 기기에 저장된 그대로의 파티. 저장은 이것으로 한다 */
  storedParties: Party[]
}

/** 매주 시간을 정하는 파티 */
export function useParties(): Parties {
  const { data: storedParties = NO_PARTIES } = useQuery(partiesOptions)
  const { data: scope } = useQuery(hiddenMapleIdsOptions)
  const parties = useMemo(
    () => visibleParties(storedParties, hiddenOcidOf(scope ?? NO_HIDDEN_MAPLE_IDS)),
    [storedParties, scope],
  )
  return { parties, storedParties }
}

/** 아직 안 읽었으면 읽어 숨은 보스를 뺀 목록. 알림을 눌러 들어온 화면이 그 회차를 찾을 때 쓴다. 숨은 회차는 찾지 못한다. */
export async function loadPartyAppointments(): Promise<PartyAppointment[]> {
  const [appointments, scope] = await Promise.all([
    queryClient.ensureQueryData(partyAppointmentsOptions),
    queryClient.ensureQueryData(hiddenMapleIdsOptions),
  ])
  return visibleAppointments(appointments, hiddenOcidOf(scope))
}

export async function savePartyAppointments(next: PartyAppointment[]): Promise<void> {
  // 저장이 먼저다. 저장이 실패했는데 캐시만 바뀌면 다시 켰을 때 약속이 사라진다.
  await setPartyAppointments(next)
  queryClient.setQueryData(queryKeys.partyAppointments(), next)
  // 재조정은 저장소를 읽으니 저장 뒤에 부른다.
  void requestNotificationReconcile()
}

/**
 * 파티와 스케줄을 함께 저장한다. 서버가 스케줄을 받을 때 가리키는 파티 줄이 있도록 파티를 먼저 적는다.
 * 읽은 그대로의 파티 배열이면 파티는 적지 않는다.
 */
export async function savePartySchedule(next: PartyBook): Promise<void> {
  if (next.parties !== queryClient.getQueryData(queryKeys.parties())) {
    await setParties(next.parties)
    queryClient.setQueryData(queryKeys.parties(), next.parties)
  }
  await savePartyAppointments(next.appointments)
}
