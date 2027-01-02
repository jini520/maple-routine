import { detectWorldLeap } from '../world-leap'
import type { MapleCharacter } from '../../../types'

// 실제로 겪은 사례를 세운다(2026-09-11). 챌린저스2 의 지내우시가 `character/list` 에서 빠지고, 엘리시움에 같은
// 이름·직업·레벨의 캐릭터가 새 ocid 로 나타났다. ocid 는 길이만 실제와 같은 가짜 값이다. 공개 저장소에 실제 ocid 를 두지 않는다.
const 옛프로필 = {
  ocid: '0123456789abcdef0123456789abcdef',
  name: '지내우시',
  world: '챌린저스2',
  worldKey: 'challengers_2',
  jobClass: '레테',
  level: 285,
  imageUrl: 'https://open.api.nexon.com/look/old',
}

const 새캐릭터: MapleCharacter = {
  ocid: 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
  name: '지내우시',
  world: '엘리시움',
  worldKey: 'elysium',
  jobClass: '레테',
  level: 285,
}

const 남 = (over: Partial<MapleCharacter>): MapleCharacter => ({
  ocid: 'other',
  name: '낟낟',
  world: '엘리시움',
  worldKey: 'elysium',
  jobClass: '렌',
  level: 295,
  ...over,
})

const 묻는가 = (from: Partial<typeof 옛프로필>, roster: readonly MapleCharacter[], tracked: readonly string[] = []) =>
  detectWorldLeap({ ...옛프로필, ...from }, roster, new Set(tracked))

// 캐릭터 이름은 게임 전체에서 하나다. 지우거나 오래 접속하지 않은 캐릭터에는 다른 월드의 짝이 없어, 옛 월드가 어디였는지는 보지 않는다.
describe('이름 · 직업이 같은 캐릭터가 다른 월드에 하나 있으면 묻는다', () => {
  it('겪은 사례를 그대로 짚는다', () => {
    expect(detectWorldLeap(옛프로필, [새캐릭터, 남({})], new Set())).toEqual({ kind: 'confirmed', from: 옛프로필, to: 새캐릭터 })
  })

  it('일반 월드끼리의 리프도 묻는다', () => {
    expect(묻는가({ worldKey: 'bera' }, [새캐릭터])).toMatchObject({ kind: 'confirmed', to: { ocid: 새캐릭터.ocid } })
  })

  // 이전한 뒤 레벨업했을 수 있다.
  it('짝의 레벨이 더 높아도 묻는다', () => {
    expect(묻는가(옛프로필, [{ ...새캐릭터, level: 290 }])).toMatchObject({ kind: 'confirmed' })
  })

  // 모름을 다름으로 읽으면, 레벨을 잃은 스냅샷에는 영영 묻지 않는다.
  it('옛 레벨을 모르면 레벨을 견주지 않는다', () => {
    expect(detectWorldLeap({ ...옛프로필, level: null }, [새캐릭터], new Set())).toMatchObject({ kind: 'confirmed' })
  })

  // 사용자가 리프 뒤에 새 캐릭터를 직접 추가한 경우다. 바꿀 것은 없고 옛 것을 빼는 일만 남는다.
  it('짝을 이미 관리 중이면 옛 캐릭터를 뺄지 묻는다', () => {
    expect(묻는가(옛프로필, [새캐릭터], [새캐릭터.ocid])).toEqual({ kind: 'alreadyTracked', from: 옛프로필, to: 새캐릭터 })
  })
})

describe('묻지 않는 경우', () => {
  it.each<[string, Parameters<typeof detectWorldLeap>[0], readonly MapleCharacter[]]>([
    ['옛 월드를 모른다', { ...옛프로필, world: null, worldKey: null }, [새캐릭터]],
    ['짝이 같은 월드에 있다. 지우고 다시 만든 캐릭터다', { ...옛프로필, worldKey: 'elysium' }, [새캐릭터]],
    ['챌린저스 월드에서 지웠다. 짝이 없다', 옛프로필, [남({})]],
    ['이름이 같아도 직업이 다르다', 옛프로필, [{ ...새캐릭터, jobClass: '보우마스터' }]],
    ['옛 직업을 모른다', { ...옛프로필, jobClass: null }, [새캐릭터]],
    ['짝이 둘이다. 고를 근거가 응답 순서뿐이다', 옛프로필, [새캐릭터, { ...새캐릭터, ocid: 'another', worldKey: 'scania' }]],
    ['짝의 레벨이 더 낮다. 리프는 레벨을 유지한다', 옛프로필, [{ ...새캐릭터, level: 284 }]],
  ])('%s', (_이유, stranded, roster) => {
    expect(detectWorldLeap(stranded, roster, new Set())).toBeNull()
    expect(detectWorldLeap(stranded, roster, new Set(roster.map((character) => character.ocid)))).toBeNull()
  })
})
