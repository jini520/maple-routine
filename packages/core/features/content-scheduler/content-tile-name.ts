/**
 * 웹 스케줄러 타일의 이름. 타일이 좁아 긴 이름을 컨텐츠 표 `shortName` 으로 지역과 내용 두 줄로 나누거나 줄인다.
 *
 * 이름마다 나눌 자리를 따로 적지 않고 표의 `name` 과 `shortName` 두 칸만으로 가른다. 이름이 `shortName` 으로 시작하고 그 뒤가
 * 띄어쓰기나 `의 ` 면 `shortName` 이 지역 이름이다(`기어드락` / `크로노스의 잔재 수집`). 단어 중간에서 끊기면 나누지 않고
 * `shortName` 만 쓴다. 나누면 `에 도전해보겠나?` 같은 조각이 내용 줄이 되기 때문이다.
 */
import { findContent } from '../../lib/scheduler/contents'

export interface ContentTileName {
  /** 지역 이름. 나누지 않는 이름이면 `null` 이다 */
  readonly region: string | null
  readonly title: string
}

const REGION_JOINS = [' ', '의 '] as const

/**
 * @param contentKey 컨텐츠 key. 표에 없는 컨텐츠는 `null` 이고 이름을 그대로 쓴다
 * @param name 타일에 쓸 이름. 컨텐츠 표 이름이고, 표에 없으면 API 이름이다
 * @example const { region, title } = contentTileNameOf(item.content.contentKey, status.name)
 */
export function contentTileNameOf(contentKey: string | null, name: string): ContentTileName {
  const shortName = findContent(contentKey)?.shortName
  if (shortName === undefined || shortName === name || !name.startsWith(shortName)) return { region: null, title: name }
  const rest = name.slice(shortName.length)
  const join = REGION_JOINS.find((candidate) => rest.startsWith(candidate))
  return join === undefined ? { region: null, title: shortName } : { region: shortName, title: rest.slice(join.length) }
}
