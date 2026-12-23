/**
 * 캐릭터별 친 메소 획득량. 사냥 계산기 · 핸즈의 새 기록에서 친 캐릭터 메소 획득량이고, 넥슨 값이 그보다 커질 때까지 다음 새 기록에
 * 선다. 계산기와 핸즈가 한 값을 함께 쓴다. 두 폼 모두 캐릭터 메소 획득량을 치고, 핸즈 혜택은 그 위에 더하기 때문이다.
 *
 * 값을 행에 박는 것과 별개다. 지난 기록의 메소 획득량은 그 행에 있어 여기 값이 바뀌어도 소급하지 않는다.
 */
import { preferences } from './ports'
import { STORAGE_KEYS } from './keys'

/** ocid → 그 캐릭터의 친 메소 획득량(%). */
export type TypedMesoRates = Readonly<Record<string, number>>

/** 상한 캐릭터 몫은 그 몫만 뺀다. 폼은 이 값으로 금액을 세서, 0 이상의 정수가 아니면 금액이 깨진다. */
function parse(raw: string): Record<string, number> {
  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
    return Object.fromEntries(
      Object.entries(value).filter((entry): entry is [string, number] => Number.isInteger(entry[1]) && entry[1] >= 0),
    )
  } catch {
    return {}
  }
}

async function write(rates: TypedMesoRates): Promise<void> {
  await preferences.set(STORAGE_KEYS.typedMesoRates, JSON.stringify(rates))
}

export async function getTypedMesoRates(): Promise<TypedMesoRates> {
  const raw = await preferences.get(STORAGE_KEYS.typedMesoRates)
  return raw === null ? {} : parse(raw)
}

export async function setTypedMesoRate(ocid: string, percent: number): Promise<void> {
  await write({ ...(await getTypedMesoRates()), [ocid]: percent })
}

export async function removeTypedMesoRate(ocid: string): Promise<void> {
  const current = await getTypedMesoRates()
  if (!(ocid in current)) return
  await write(Object.fromEntries(Object.entries(current).filter(([each]) => each !== ocid)))
}

/** 월드 리프한 캐릭터의 친 메소 획득량을 새 ocid 로 옮기는 함수. 새 캐릭터 몫이 있으면 리프 뒤의 그 값을 둔다. */
export async function moveTypedMesoRateToOcid(fromOcid: string, toOcid: string): Promise<void> {
  const current = await getTypedMesoRates()
  const moved = current[fromOcid]
  if (moved === undefined) return
  const rest = Object.fromEntries(Object.entries(current).filter(([ocid]) => ocid !== fromOcid))
  await write({ [toOcid]: moved, ...rest })
}
