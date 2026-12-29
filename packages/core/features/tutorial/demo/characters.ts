/** 데모 화면의 캐릭터와 날짜 */
import { resetWeekStartOf } from '../../../lib/calendar'
import { getCurrentKstDateKey } from '../../../lib/scheduler/reset-clock'
import { ADELE_IMAGE, CHEONGMYO_IMAGE, KANG_EUNHO_IMAGE } from './images'

export interface DemoCharacter {
  /** 지어낸 값. 실제 캐릭터의 것이면 그 캐릭터를 쓰는 기기에서 데모에 내 기록이 섞인다 */
  readonly ocid: string
  readonly name: string
  readonly worldKey: string
  readonly jobClass: string
  readonly level: number
  readonly imageUrl: string
}

export const KANG_EUNHO: DemoCharacter = {
  ocid: 'tutorial-demo-kang-eunho',
  name: '강은호',
  worldKey: 'scania',
  jobClass: '칼리',
  level: 299,
  imageUrl: KANG_EUNHO_IMAGE,
}

export const ADELE: DemoCharacter = {
  ocid: 'tutorial-demo-adele',
  name: '아델',
  worldKey: 'scania',
  jobClass: '아델',
  level: 298,
  imageUrl: ADELE_IMAGE,
}

export const CHEONGMYO: DemoCharacter = {
  ocid: 'tutorial-demo-cheongmyo',
  name: '청묘',
  worldKey: 'elysium',
  jobClass: '칼리',
  level: 299,
  imageUrl: CHEONGMYO_IMAGE,
}

/** 화면에 서는 차례. 첫 캐릭터가 설명에 나오는 캐릭터다 */
export const DEMO_CHARACTERS: readonly DemoCharacter[] = [KANG_EUNHO, ADELE, CHEONGMYO]

/** 데모 화면의 지금. 보는 날이 든 주의 목요일 저녁이라 이번 주에 정하는 파티 시간이 지난 시간이 되지 않는다 */
export function demoNowOf(now: Date): Date {
  return new Date(`${resetWeekStartOf(getCurrentKstDateKey(now))}T18:30:00+09:00`)
}
