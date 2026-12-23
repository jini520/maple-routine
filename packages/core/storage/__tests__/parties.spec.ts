import { bossDifficultyIdOf } from '../../lib/boss/bosses'
import type { Party } from '../../types/party'
import { STORAGE_KEYS } from '../keys'
import { getParties, movePartiesToOcid, setParties } from '../parties'
import { installFakePreferences } from './fake-preferences'

const PARTY: Party = {
  id: '3f2b6c1e-8d4a-4c2f-9b1e-5a7d0c9e2f41',
  bosses: [{ bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' }],
  leadMinutes: 10,
  memo: '세렌 연습',
}
const STORED = {
  id: PARTY.id,
  bosses: [{ bossDifficultyId: bossDifficultyIdOf('limbo', 'hard')!, ocid: 'ocid-1' }],
  alarmMinutesBefore: 10,
  memo: '세렌 연습',
}

let prefs = installFakePreferences()

beforeEach(() => {
  prefs = installFakePreferences()
})

it('서버 칸 이름과 난이도 줄 id 로 적고 되읽는다', async () => {
  await setParties([PARTY])

  expect(JSON.parse((await prefs.get(STORAGE_KEYS.parties))!)).toEqual([STORED])
  expect(await getParties()).toEqual([PARTY])
})

it('깨진 값은 빈 목록이고, 모양이 틀렸거나 아는 보스가 없는 파티는 그 파티만 버린다', async () => {
  await prefs.set(STORAGE_KEYS.parties, '{not json')
  expect(await getParties()).toEqual([])

  const unknown = { ...STORED, bosses: [{ bossDifficultyId: 'nope', ocid: 'ocid-1' }] }
  await prefs.set(STORAGE_KEYS.parties, JSON.stringify([{ id: 'x' }, unknown, STORED]))
  expect(await getParties()).toEqual([PARTY])
})

it('월드 리프는 보스 판의 옛 ocid 를 새 ocid 로 바꾸고, 바꾼 것이 있으면 참이다', async () => {
  await setParties([PARTY])

  await expect(movePartiesToOcid('ocid-7', 'ocid-9')).resolves.toBe(false)
  await expect(movePartiesToOcid('ocid-1', 'ocid-9')).resolves.toBe(true)
  expect((await getParties())[0]!.bosses).toEqual([{ ...PARTY.bosses[0], ocid: 'ocid-9' }])
})
