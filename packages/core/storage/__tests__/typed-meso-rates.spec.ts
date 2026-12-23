import { installFakePreferences } from './fake-preferences'
import { getTypedMesoRates, moveTypedMesoRateToOcid, removeTypedMesoRate, setTypedMesoRate } from '../typed-meso-rates'

let prefs = installFakePreferences()

beforeEach(() => {
  prefs = installFakePreferences()
})

it('같은 캐릭터를 다시 적으면 그 몫만 바뀌고, 지우면 그 몫만 빠진다', async () => {
  await setTypedMesoRate('ocid-1', 180)
  await setTypedMesoRate('ocid-2', 0)
  await setTypedMesoRate('ocid-1', 175)
  expect(await getTypedMesoRates()).toEqual({ 'ocid-1': 175, 'ocid-2': 0 })

  await removeTypedMesoRate('ocid-1')
  expect(await getTypedMesoRates()).toEqual({ 'ocid-2': 0 })
})

// 폼은 이 값을 칸에 세우고 금액을 센다. 숫자가 아닌 값이 서면 금액이 NaN 이 된다. 한 캐릭터 몫이 상했으면 그 몫만 뺀다.
it('상한 값은 빈 표이고, 0 이상의 정수가 아닌 캐릭터 몫은 뺀다', async () => {
  await prefs.set('typedMesoRates', '{')
  expect(await getTypedMesoRates()).toEqual({})

  await prefs.set('typedMesoRates', '[]')
  expect(await getTypedMesoRates()).toEqual({})

  await prefs.set('typedMesoRates', JSON.stringify({ 'ocid-1': 180, 'ocid-2': '180', 'ocid-3': -1, 'ocid-4': 1.5, 'ocid-5': null }))
  expect(await getTypedMesoRates()).toEqual({ 'ocid-1': 180 })
})

describe('월드 리프한 캐릭터의 친 메소 획득량을 새 ocid 로 옮긴다', () => {
  it('옛 ocid 몫을 새 ocid 로 옮기고 옛 몫을 지운다', async () => {
    await setTypedMesoRate('ocid-old', 180)
    await setTypedMesoRate('ocid-other', 120)

    await moveTypedMesoRateToOcid('ocid-old', 'ocid-new')

    expect(await getTypedMesoRates()).toEqual({ 'ocid-new': 180, 'ocid-other': 120 })
  })

  // 새 캐릭터로 이미 친 값은 리프 뒤의 세팅이다.
  it('새 ocid 몫이 이미 있으면 그것을 둔다', async () => {
    await setTypedMesoRate('ocid-old', 180)
    await setTypedMesoRate('ocid-new', 200)

    await moveTypedMesoRateToOcid('ocid-old', 'ocid-new')

    expect(await getTypedMesoRates()).toEqual({ 'ocid-new': 200 })
  })
})
