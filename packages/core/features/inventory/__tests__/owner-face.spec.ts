import { holderFaceOcid, ownerFaceOcid, type OwnerCharacter } from '../owner-face'

const SCANIA = { accountId: 'maple-a', worldKey: 'scania' }

function character(ocid: string, level: number, extra: Partial<OwnerCharacter> = {}): OwnerCharacter {
  return { ocid, name: ocid, level, ...SCANIA, unavailable: false, ...extra }
}

describe('ownerFaceOcid', () => {
  it('앱의 대표 캐릭터가 그 메이플 ID · 월드에 있으면 레벨과 상관없이 그 캐릭터다', () => {
    const characters = [character('high', 290), character('rep', 220)]

    expect(ownerFaceOcid(SCANIA, characters, 'rep')).toBe('rep')
  })

  it('대표 캐릭터가 다른 메이플 ID · 월드에 있으면 이 주인의 캐릭터에서 고른다', () => {
    const characters = [character('rep', 290, { worldKey: 'bera' }), character('mine', 220)]

    expect(ownerFaceOcid(SCANIA, characters, 'rep')).toBe('mine')
  })

  it('대표가 없으면 조회 가능한 캐릭터 가운데 레벨이 가장 높은 캐릭터다', () => {
    const characters = [character('blocked', 295, { unavailable: true }), character('low', 200), character('high', 280)]

    expect(ownerFaceOcid(SCANIA, characters, null)).toBe('high')
  })

  it('모두 조회 불가면 레벨이 가장 높은 캐릭터다', () => {
    const characters = [character('low', 200, { unavailable: true }), character('high', 280, { unavailable: true })]

    expect(ownerFaceOcid(SCANIA, characters, null)).toBe('high')
  })

  it('레벨이 같으면 이름순이다', () => {
    const characters = [character('나비', 250), character('가람', 250)]

    expect(ownerFaceOcid(SCANIA, characters, null)).toBe('가람')
  })

  it('그 메이플 ID · 월드에 추적 캐릭터가 없으면 얼굴이 없다', () => {
    expect(ownerFaceOcid(SCANIA, [character('other', 250, { accountId: 'maple-b' })], null)).toBeNull()
  })
})

// 인벤토리에서 캐릭터는 어느 창고의 아이템인지 보이는 표시다. 관리하지 않는 캐릭터의 얼굴은 세우지 않는다.
describe('holderFaceOcid', () => {
  const characters = [character('rep', 290), character('nowhere', 250, { accountId: null, worldKey: null })]

  it('캐릭터 관리의 캐릭터는 메이플 ID · 월드를 몰라도 그 캐릭터다', () => {
    expect(holderFaceOcid('nowhere', { accountId: null, worldKey: null }, characters, null)).toBe('nowhere')
  })

  it('캐릭터 관리에서 뺀 캐릭터는 그 메이플 ID · 월드의 대표 캐릭터다', () => {
    expect(holderFaceOcid('gone', SCANIA, characters, null)).toBe('rep')
  })

  it('대표 캐릭터를 정할 수 없는 뺀 캐릭터는 얼굴이 없다', () => {
    expect(holderFaceOcid('gone', { ...SCANIA, worldKey: 'bera' }, characters, null)).toBeNull()
    expect(holderFaceOcid('gone', { ...SCANIA, worldKey: null }, characters, null)).toBeNull()
  })
})
