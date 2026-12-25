/**
 * 지금 서 있는 튜토리얼과 본 표시. 화면은 들어왔을 때 `enterTutorial` 을, 떠날 때 `leaveTutorial` 을 부르고, 그리는 쪽은
 * `useTutorialStore` 의 `run` 을 읽는다.
 */
import { create } from 'zustand'

import { getSeenGuides, setSeenGuides, type SeenGuides } from '../../storage/seen-guides'
import { holdReviewRequest } from '../app-review/request'
import { recordUsageAction } from '../usage-log/record'
import { neededTutorialTopics } from './eligibility'
import {
  tutorialStepsOf,
  tutorialTopicsOf,
  type TutorialAnchor,
  type TutorialPage,
  type TutorialStep,
  type TutorialTopic,
} from './steps'

export interface TutorialRun {
  page: TutorialPage
  topics: readonly TutorialTopic[]
  steps: readonly TutorialStep[]
  index: number
}

export interface TutorialState {
  run: TutorialRun | null
  /** 튜토리얼을 감춘 창의 수. 0 이어야 보인다 */
  holds: number
  /** 본 표시가 바뀐 횟수. 화면이 다음 튜토리얼을 다시 물을 때를 안다 */
  revision: number
}

export interface EnterTutorialOptions {
  /** 지금은 가리킬 것이 없는 주제. 본 것으로 적지 않고 다음에 보여 준다 */
  absent?: readonly TutorialTopic[]
  /** 이 화면에 필요 없는 단계의 가리키는 곳 */
  omit?: readonly TutorialAnchor[]
}

export const useTutorialStore = create<TutorialState>()(() => ({ run: null, holds: 0, revision: 0 }))

let guides: SeenGuides | null = null
/** 페이지마다 떠난 횟수. 판정을 기다리는 사이에 떠났는지 안다 */
const departures = new Map<TutorialPage, number>()
/** 첫 단계의 가리킬 곳을 찾지 못해 이번에 들어온 동안은 띄우지 않는 페이지 */
const lost = new Set<TutorialPage>()
let releaseReview: (() => void) | null = null

function nameOf(page: TutorialPage, topic: TutorialTopic): string {
  return `${page}:${topic}`
}

/** 저장하지 못해도 이번 실행에서는 본 것이다. */
function saveGuides(next: SeenGuides): Promise<void> {
  guides = next
  useTutorialStore.setState(({ revision }) => ({ revision: revision + 1 }))
  return setSeenGuides(next).catch(() => undefined)
}

function markSeen(page: TutorialPage, topics: readonly TutorialTopic[]): void {
  if (guides === null || topics.length === 0) return
  void saveGuides({ ...guides, seen: [...new Set([...guides.seen, ...topics.map((topic) => nameOf(page, topic))])] })
}

function show(run: TutorialRun): void {
  releaseReview ??= holdReviewRequest()
  useTutorialStore.setState({ run })
}

function close(): void {
  releaseReview?.()
  releaseReview = null
  useTutorialStore.setState({ run: null })
}

/** 아직 보지 않은 주제 가운데 이 사람이 볼 것. 볼 사람이 아닌 주제는 본 것으로 적는다. */
async function topicsToShow(page: TutorialPage): Promise<TutorialTopic[]> {
  guides ??= await getSeenGuides()
  const { seen, replay } = guides
  const unseen = tutorialTopicsOf(page).filter((topic) => !seen.includes(nameOf(page, topic)))
  if (unseen.length === 0) return []
  // 파티를 저장하면 볼 사람이 아니게 되므로 다시 판정하지 않는다. 앞 단계를 끝까지 본 사람만 여기로 온다.
  if (page === 'party-time') return seen.includes(nameOf('party-schedule', 'weekly-time')) ? unseen : []
  if (replay) return unseen

  const needed = await neededTutorialTopics(page)
  const unneeded = unseen.filter((topic) => !needed.includes(topic))
  markSeen(page, unneeded)
  if (page === 'party-schedule') markSeen('party-time', unneeded)
  return unseen.filter((topic) => needed.includes(topic))
}

/**
 * 그 페이지의 튜토리얼을 시작한다. 볼 것이 없거나 다른 튜토리얼이 서 있으면 아무것도 하지 않는다. 저장소를 못 읽으면 띄우지 않는다.
 *
 * @example void enterTutorial('boss-profit', { absent: hasBossRow ? [] : ['party-size', 'difficulty'] })
 */
export async function enterTutorial(page: TutorialPage, { absent = [], omit = [] }: EnterTutorialOptions = {}): Promise<void> {
  if (useTutorialStore.getState().run !== null || lost.has(page)) return
  const departed = departures.get(page) ?? 0
  const topics = (await topicsToShow(page).catch(() => [])).filter((topic) => !absent.includes(topic))
  if (useTutorialStore.getState().run !== null || departed !== (departures.get(page) ?? 0)) return
  const steps = tutorialStepsOf(page, topics, omit)
  if (steps.length === 0) return
  show({ page, topics, steps, index: 0 })
  recordUsageAction(`guide-shown:${page}`)
}

/** 페이지를 떠남. 서 있던 튜토리얼은 본 것으로 적지 않고 닫는다. */
export function leaveTutorial(page: TutorialPage): void {
  departures.set(page, (departures.get(page) ?? 0) + 1)
  lost.delete(page)
  if (useTutorialStore.getState().run?.page === page) close()
}

function goNext(run: TutorialRun): void {
  if (run.index + 1 < run.steps.length) {
    useTutorialStore.setState({ run: { ...run, index: run.index + 1 } })
    return
  }
  close()
  markSeen(run.page, run.topics)
  recordUsageAction(`guide-done:${run.page}`)
}

/** 말풍선의 `다음` · `확인`. */
export function advanceTutorial(): void {
  const { run } = useTutorialStore.getState()
  if (run?.steps[run.index]?.advance === 'next') goNext(run)
}

/**
 * 화면의 버튼이 눌림. 지금 단계가 가리키는 버튼이면 넘어간다.
 *
 * @returns 넘어갔으면 참. 여닫는 버튼은 이때 뒤집지 않고 연다. 이미 열려 있던 것을 닫으면 다음에 가리킬 곳이 사라진다
 * @example setIsOpen((open) => pressTutorial('party-add') || !open)
 */
export function pressTutorial(anchor: TutorialAnchor): boolean {
  const { run } = useTutorialStore.getState()
  const step = run?.steps[run.index]
  if (run === null || step?.advance !== 'press' || step.anchor !== anchor) return false
  goNext(run)
  return true
}

function endEarly(run: TutorialRun): void {
  close()
  markSeen(run.page, run.topics)
  if (run.page === 'party-schedule') markSeen('party-time', run.topics)
}

export function skipTutorial(): void {
  const { run } = useTutorialStore.getState()
  if (run === null) return
  endEarly(run)
  recordUsageAction(`guide-skip:${run.page}:${run.steps[run.index]!.number}`)
}

/** 가리킬 곳을 찾지 못함. 첫 단계면 본 것으로 적지 않고 다음에 들어왔을 때 다시 띄운다. */
export function loseTutorialAnchor(): void {
  const { run } = useTutorialStore.getState()
  if (run === null) return
  if (run.index === 0) {
    lost.add(run.page)
    close()
  } else {
    endEarly(run)
  }
  recordUsageAction(`guide-lost:${run.page}:${run.steps[run.index]!.number}`)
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

/** 더보기의 `튜토리얼 다시 보기`. 본 것을 모두 지우고, 쓴 적이 있는지 보지 않고 페이지마다 한 번씩 띄운다. */
export function replayTutorials(): Promise<void> {
  return saveGuides({ seen: [], replay: true })
}

/** 테스트 전용. 모듈에 든 값을 비운다. */
export function __resetTutorialForTest(): void {
  releaseReview?.()
  releaseReview = null
  guides = null
  departures.clear()
  lost.clear()
  useTutorialStore.setState({ run: null, holds: 0, revision: 0 })
}
