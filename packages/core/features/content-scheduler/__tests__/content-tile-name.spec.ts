// 웹 스케줄러 타일의 이름. 타일 폭이 좁아 긴 이름을 컨텐츠 표 `shortName` 으로 지역과 내용으로 나누거나 줄인다. 이름마다 따로 적지 않고
// 표의 두 칸만으로 가르므로, 어느 이름이 어떻게 갈리는지를 표의 실제 줄로 고정한다.
import { contentTileNameOf } from '../content-tile-name'

describe('contentTileNameOf', () => {
  it.each([
    ['daily_quest_geardrak', '기어드락 크로노스의 잔재 수집', { region: '기어드락', title: '크로노스의 잔재 수집' }],
    ['daily_quest_arcs', '호텔 아르크스 주변 청소', { region: '호텔 아르크스', title: '주변 청소' }],
    ['daily_quest_lacheln', '레헬른의 평온한 밤', { region: '레헬른', title: '평온한 밤' }],
  ])('%s: shortName 뒤가 띄어쓰기나 `의 ` 라서 지역과 내용으로 나뉜다', (key, name, expected) => {
    expect(contentTileNameOf(key, name)).toEqual(expected)
  })

  it('shortName 뒤가 단어 중간이면 나누지 않고 shortName 만 남긴다. 나누면 `에 도전해보겠나?` 같은 조각이 내용 줄이 된다', () => {
    expect(contentTileNameOf('monster_park_extreme', '익스트림 몬스터파커에 도전해보겠나?')).toEqual({ region: null, title: '익스트림 몬스터파커' })
  })

  it.each([
    ['shortName 과 같은 이름', 'erda_spectrum', '에르다 스펙트럼'],
    ['shortName 으로 시작하지 않는 이름', 'monster_park', '몬스터파크'],
    ['띄어쓰기만 다른 이름', 'epic_dungeon_angler_company', '앵글러 컴퍼니'],
    ['표에 없는 컨텐츠', null, '새 컨텐츠'],
  ])('%s: 그대로 한 줄이다', (_, key, name) => {
    expect(contentTileNameOf(key, name)).toEqual({ region: null, title: name })
  })
})
