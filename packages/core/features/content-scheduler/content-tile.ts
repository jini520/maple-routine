/**
 * 스케줄러 컨텐츠 타일에 쓰는 이름 · 글자 · 완료. 앱과 웹의 타일이 같은 값을 그리게 하는 계산.
 *
 * 타일은 퀘스트 상태(`완료` · `진행 중` · `시작 안함`)를 글자로 쓰지 않는다. 끝난 것만 흐리게 그리고, 남은 일은 흐리지 않은 타일로 읽는다.
 * 점수나 층수를 적는 타일은 상한이 없는 값이라 끝나도 흐리지 않는다.
 */
import { contentCheckTypeOf } from '../../lib/scheduler/contents'
import { dailyContentCompletion, weeklyContentCompletion } from './content-completion'
import type { ScheduledContent } from './content-groups'
import type { ContentList } from './content-lists'
import { QUEST_STATE_LABELS, dailyContentStatus, weeklyContentStatus } from './content-status'
import { contentTileNameOf, type ContentTileName } from './content-tile-name'

export interface ContentTile extends ContentTileName {
  /** 그림을 까는 타일인가. 표에 없는 횟수 컨텐츠는 그림이 없다 */
  readonly illustrated: boolean
  /** 흐리게 그리고 `CLEAR` 를 다는가. 완료 판정을 따르되, 점수나 층수를 적는 타일은 완료여도 `false` 다 */
  readonly complete: boolean
  /** 오른쪽 위의 숫자와 단위(`7` `/14` · `2400` `점`) */
  readonly number: { readonly value: string; readonly unit: string } | null
  /** 오른쪽 위의 흐린 글자(`진행 불가` · `마감`) */
  readonly word: string | null
}

/** 타일에 쓰지 않는 글자 */
const HIDDEN_LABELS = new Set(Object.values(QUEST_STATE_LABELS))

/** 숫자로 시작하는 상태 글자(`7/14` · `2400점` · `61층` · `2회 완료`)를 숫자와 단위로 나눈다 */
const NUMBER_LABEL = /^(\d+)(.*)$/

/**
 * @param list 항목이 든 목록. 진행 불가를 가를 레벨과 마감한 key 를 읽는다
 * @example const tile = contentTileOf(item, list) // tile.number?.value === '7'
 */
export function contentTileOf(item: ScheduledContent, list: Pick<ContentList, 'characterLevel' | 'closedKeys'>): ContentTile {
  const { contentKey } = item.content
  const status =
    item.section === 'daily'
      ? dailyContentStatus(item.content, list.characterLevel)
      : weeklyContentStatus(item.content, list.characterLevel, contentKey !== null && list.closedKeys.has(contentKey))
  const completed = (item.section === 'daily' ? dailyContentCompletion(item.content) : weeklyContentCompletion(item.content)) === 'complete'
  const { label } = status
  const number = label === null ? null : NUMBER_LABEL.exec(label)
  const word = label !== null && number === null && !HIDDEN_LABELS.has(label) ? label : null
  // 플래그 레이스도 점수로 세지만 숫자를 적지 않는다. 흐리지 않으면 했는지 알 수 없다.
  const showsScore = number !== null && contentCheckTypeOf(contentKey) === 'score'
  return {
    ...contentTileNameOf(contentKey, status.name),
    illustrated: status.illustrated,
    complete: word === null && completed && !showsScore,
    number: number === null ? null : { value: number[1], unit: number[2] },
    word,
  }
}
