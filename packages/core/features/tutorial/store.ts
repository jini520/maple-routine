/**
 * 지금 서 있는 튜토리얼과 본 표시. 화면은 들어왔을 때 `enterTutorial` 을, 떠날 때 `leaveTutorial` 을 부르고, 그리는 쪽은
 * `useTutorialStore` 의 `run` 을 읽는다.
 */
import { create } from 'zustand'

import { getSeenGuides, setSeenGuides } from '../../storage/seen-guides'
import { holdReviewRequest } from '../app-review/request'
import { recordUsageAction } from '../usage-log/record'
import { hasDemoData } from './demo/data'
import { neededTutorialTopics } from './eligibility'
import { tutorialMovesOf, tutorialTopicsOf, type TutorialLayout, type TutorialMove, type TutorialPage, type TutorialTopic } from './steps'

export interface TutorialRun {
  page: TutorialPage
  topics: readonly TutorialTopic[]
  moves: readonly TutorialMove[]
  /** 지금 동작의 순번 */
  index: number
}

export interface TutorialState {
  run: TutorialRun | null
  /** 튜토리얼을 감춘 창의 수. 0 이어야 보인다 */
  holds: number
}

export const useTutorialStore = create<TutorialState>()(() => ({ run: null, holds: 0 }))

/** 본 튜토리얼의 이름. 저장소에서 읽기 전에는 `null` 이다 */
let seen: readonly string[] | null = null
/** 페이지마다 떠난 횟수. 판정을 기다리는 사이에 떠났는지 안다 */
const departures = new Map<TutorialPage, number>()
/** 첫 동작의 가리킬 곳을 찾지 못해 이번에 들어온 동안은 띄우지 않는 페이지 */
const lost = new Set<TutorialPage>()
let releaseReview: (() => void) | null = null

function nameOf(page: TutorialPage, topic: TutorialTopic): string {
  return `${page}:${topic}`
}

/** 보스 관리에서 인원을 정해 저장하는 단계는 두 페이지에 있다. 한쪽에서 끝까지 본 사람에게 다른 쪽에서 되풀이하지 않는다. */
const SHARED: Partial<Record<TutorialPage, TutorialPage>> = { 'boss-manage': 'boss-profit', 'boss-profit': 'boss-manage' }

/** 저장하지 못해도 이번 실행에서는 본 것이다. */
function markSeen(names: readonly string[]): void {
  if (seen === null || names.length === 0) return
  seen = [...new Set([...seen, ...names])]
  void setSeenGuides(seen).catch(() => undefined)
}

function namesOf(page: TutorialPage, topics: readonly TutorialTopic[]): string[] {
  return topics.map((topic) => nameOf(page, topic))
}

function start(page: TutorialPage, topics: readonly TutorialTopic[], layout: TutorialLayout): void {
  const moves = tutorialMovesOf(page, topics, layout)
  if (moves.length === 0) return
  releaseReview ??= holdReviewRequest()
  useTutorialStore.setState({ run: { page, topics, moves, index: 0 } })
  recordUsageAction(`guide-shown:${page}`)
}

function close(): void {
  releaseReview?.()
  releaseReview = null
  useTutorialStore.setState({ run: null })
}

/** 아직 보지 않은 주제 가운데 이 사람이 볼 것. 볼 사람이 아닌 주제는 본 것으로 적는다. */
async function topicsToShow(page: TutorialPage): Promise<TutorialTopic[]> {
  const before = (seen ??= await getSeenGuides())
  const unseen = tutorialTopicsOf(page).filter((topic) => !before.includes(nameOf(page, topic)))
  if (unseen.length === 0) return []

  const needed = await neededTutorialTopics(page)
  const unneeded = unseen.filter((topic) => !needed.includes(topic))
  markSeen(namesOf(page, unneeded))
  return unseen.filter((topic) => needed.includes(topic))
}

/**
 * 그 페이지의 튜토리얼을 시작한다. 볼 것이 없거나 다른 튜토리얼이 서 있으면 아무것도 하지 않는다. 저장소를 못 읽거나 데모를 그릴
 * 보스 표를 받은 적이 없으면 띄우지 않고, 본 것으로 적지도 않는다.
 *
 * @example void enterTutorial('boss-profit', 'app')
 */
export async function enterTutorial(page: TutorialPage, layout: TutorialLayout): Promise<void> {
  if (useTutorialStore.getState().run !== null || lost.has(page) || !hasDemoData()) return
  const departed = departures.get(page) ?? 0
  const topics = await topicsToShow(page).catch(() => [])
  if (useTutorialStore.getState().run !== null || departed !== (departures.get(page) ?? 0)) return
  start(page, topics, layout)
}

/**
 * 더보기의 목록에서 고른 튜토리얼을 재생한다. 본 적이 있는지, 볼 사람인지 보지 않고 모든 주제를 보여 준다.
 *
 * @example const started = await playTutorial('boss-profit', 'app')
 * @returns 데모를 그릴 표를 받은 적이 없어 시작하지 못했으면 거짓
 */
export async function playTutorial(page: TutorialPage, layout: TutorialLayout): Promise<boolean> {
  if (!hasDemoData()) return false
  seen ??= await getSeenGuides().catch(() => null)
  start(page, tutorialTopicsOf(page), layout)
  return true
}

/** 더보기를 떠남. 목록에서 골라 재생하던 튜토리얼을 본 것으로 적지 않고 닫는다. */
export function stopTutorial(): void {
  if (useTutorialStore.getState().run !== null) close()
}

/** 페이지를 떠남. 서 있던 튜토리얼은 본 것으로 적지 않고 닫는다. */
export function leaveTutorial(page: TutorialPage): void {
  departures.set(page, (departures.get(page) ?? 0) + 1)
  lost.delete(page)
  if (useTutorialStore.getState().run?.page === page) close()
}

function goNext(run: TutorialRun): void {
  if (run.index + 1 < run.moves.length) {
    useTutorialStore.setState({ run: { ...run, index: run.index + 1 } })
    return
  }
  close()
  const shared = SHARED[run.page]
  markSeen([
    ...namesOf(run.page, run.topics),
    ...(shared !== undefined && run.topics.includes('party-setting') ? [nameOf(shared, 'party-setting')] : []),
  ])
  recordUsageAction(`guide-done:${run.page}`)
}

function goNextFrom(advance: TutorialMove['advance']): void {
  const { run } = useTutorialStore.getState()
  if (run?.moves[run.index]?.advance === advance) goNext(run)
}

/** 말풍선의 `다음` · `확인`. */
export function advanceTutorial(): void {
  goNextFrom('look')
}

/** 밝힌 곳이 눌림. */
export function pressTutorial(): void {
  goNextFrom('press')
}

function endEarly(run: TutorialRun): void {
  close()
  markSeen(namesOf(run.page, run.topics))
}

/** 멈춘 동작의 문서 번호 */
function labelOf(run: TutorialRun): `${number}-${number}` {
  const move = run.moves[run.index]!
  return `${move.step}-${move.action}`
}

/** 다음 단계의 시작. 마지막 단계면 `null` 이다 */
function nextStepIndexOf({ moves, index }: TutorialRun): number | null {
  const next = moves.findIndex(({ step }, each) => each > index && step !== moves[index]!.step)
  return next < 0 ? null : next
}

/** 말풍선의 `건너뛰기`. 이 단계의 남은 동작을 넘기고 다음 단계의 시작으로 간다. */
export function skipTutorialStep(): void {
  const { run } = useTutorialStore.getState()
  const index = run === null ? null : nextStepIndexOf(run)
  if (run === null || index === null) return
  useTutorialStore.setState({ run: { ...run, index } })
  recordUsageAction(`guide-skip:${run.page}:${labelOf(run)}`)
}

/** `튜토리얼 종료하기`. 남은 단계를 두고 바로 닫는다. */
export function exitTutorial(): void {
  const { run } = useTutorialStore.getState()
  if (run === null) return
  endEarly(run)
  recordUsageAction(`guide-exit:${run.page}:${labelOf(run)}`)
}

/** 가리킬 곳을 찾지 못함. 첫 동작이면 본 것으로 적지 않고 다음에 들어왔을 때 다시 띄운다. */
export function loseTutorialAnchor(): void {
  const { run } = useTutorialStore.getState()
  if (run === null) return
  if (run.index === 0) {
    lost.add(run.page)
    close()
  } else {
    endEarly(run)
  }
  recordUsageAction(`guide-lost:${run.page}:${labelOf(run)}`)
}

/**
 * 답을 받아야 하는 창이 서 있는 동안 튜토리얼을 감춘다.
 *
 * @returns 풀기 함수
 */
export function holdTutorial(): () => void {
  let released = false
  useTutorialStore.setState(({ holds }) => ({ holds: holds + 1 }))
  return () => {
    if (released) return
    released = true
    useTutorialStore.setState(({ holds }) => ({ holds: holds - 1 }))
  }
}

/** 테스트 전용. 모듈에 든 값을 비운다. */
export function __resetTutorialForTest(): void {
  releaseReview?.()
  releaseReview = null
  seen = null
  departures.clear()
  lost.clear()
  useTutorialStore.setState({ run: null, holds: 0 })
}
