/**
 * 지금 서 있는 튜토리얼과 본 표시. 화면은 들어왔을 때 `enterTutorial` 을, 떠날 때 `leaveTutorial` 을 부르고, 그리는 쪽은
 * `useTutorialStore` 의 `run` 을 읽는다.
 */
import { create } from 'zustand'

import { getSeenGuides, setSeenGuides } from '../../storage/seen-guides'
import { holdReviewRequest } from '../app-review/request'
import { recordUsageAction } from '../usage-log/record'
import { hasDemoData } from './demo/data'
import { tutorialIntroOf, tutorialMovesOf, type TutorialIntro, type TutorialLayout, type TutorialMove, type TutorialPage } from './steps'

export interface TutorialRun {
  page: TutorialPage
  /** 가이드를 볼지 묻는 첫 화면의 글. 1단계를 시작한 뒤에는 `null` 이다 */
  intro: TutorialIntro | null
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

/** 이번 실행에서 본 페이지. 저장하지 못했어도 다시 띄우지 않는다 */
const seen = new Set<TutorialPage>()
/** 페이지마다 떠난 횟수. 본 표시를 읽는 사이에 떠났는지 안다 */
const departures = new Map<TutorialPage, number>()
/** 첫 동작의 가리킬 곳을 찾지 못해 이번에 들어온 동안은 띄우지 않는 페이지 */
const lost = new Set<TutorialPage>()
/** 더보기의 목록에서 골라 재생하는 튜토리얼인가 */
let chosen = false
let releaseReview: (() => void) | null = null

/** 저장된 이름에 더한다. 웹은 다른 탭도 같은 칸에 적으므로 적기 직전에 다시 읽는다. */
async function saveSeen(): Promise<void> {
  await setSeenGuides([...new Set([...(await getSeenGuides()), ...seen])])
}

function open(page: TutorialPage, layout: TutorialLayout, intro: TutorialIntro | null): void {
  releaseReview ??= holdReviewRequest()
  chosen = intro === null
  useTutorialStore.setState({ run: { page, intro, moves: tutorialMovesOf(page, layout), index: 0 } })
  recordUsageAction(`guide-${intro === null ? 'start' : 'shown'}:${page}`)
}

function close(): void {
  releaseReview?.()
  releaseReview = null
  useTutorialStore.setState({ run: null })
}

/**
 * 페이지에 들어옴. 처음이면 그 페이지의 가이드를 볼지 묻는다. 다른 튜토리얼이 서 있거나, 저장소를 못 읽거나, 데모를 그릴 보스 표를 받은
 * 적이 없으면 띄우지 않고, 본 것으로 적지도 않는다.
 *
 * @example void enterTutorial('boss-profit', 'app')
 */
export async function enterTutorial(page: TutorialPage, layout: TutorialLayout): Promise<void> {
  if (useTutorialStore.getState().run !== null || seen.has(page) || lost.has(page) || !hasDemoData()) return
  const departed = departures.get(page) ?? 0
  const saved = await getSeenGuides().catch(() => null)
  if (saved === null || saved.includes(page)) return
  if (useTutorialStore.getState().run !== null || departed !== (departures.get(page) ?? 0)) return
  open(page, layout, tutorialIntroOf(page, layout))
}

/** 첫 화면의 `보기`. 1단계를 시작한다. */
export function acceptTutorial(): void {
  const { run } = useTutorialStore.getState()
  if (run === null || run.intro === null) return
  useTutorialStore.setState({ run: { ...run, intro: null } })
  recordUsageAction(`guide-start:${run.page}`)
}

/** 첫 화면의 `건너뛰기`. 이 페이지의 튜토리얼은 다시 저절로 뜨지 않는다. */
export function declineTutorial(): void {
  const { run } = useTutorialStore.getState()
  if (run === null) return
  finish(run)
  recordUsageAction(`guide-decline:${run.page}`)
}

/**
 * 더보기의 목록에서 고른 튜토리얼을 재생한다. 본 적이 있는지 보지 않고, 볼지 묻지 않고 1단계부터 보여 준다.
 *
 * @example const started = playTutorial('boss-profit', 'app')
 * @returns 데모를 그릴 표를 받은 적이 없어 시작하지 못했으면 거짓
 */
export function playTutorial(page: TutorialPage, layout: TutorialLayout): boolean {
  if (!hasDemoData()) return false
  open(page, layout, null)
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

/** 닫고 본 것으로 적는다. */
function finish(run: TutorialRun): void {
  close()
  seen.add(run.page)
  void saveSeen().catch(() => undefined)
}

function goNext(run: TutorialRun): void {
  if (run.index + 1 < run.moves.length) {
    useTutorialStore.setState({ run: { ...run, index: run.index + 1 } })
    return
  }
  finish(run)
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

/** 단계 말풍선의 `건너뛰기`. 이 단계의 남은 동작을 넘기고 다음 단계의 시작으로 간다. */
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
  finish(run)
  recordUsageAction(`guide-exit:${run.page}:${labelOf(run)}`)
}

/** 가리킬 곳을 찾지 못함. 첫 동작이면 본 것으로 적지 않고 다음에 들어왔을 때 다시 띄운다. */
export function loseTutorialAnchor(): void {
  const { run } = useTutorialStore.getState()
  if (run === null) return
  if (run.index === 0) {
    if (!chosen) lost.add(run.page)
    close()
  } else {
    finish(run)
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
  seen.clear()
  departures.clear()
  lost.clear()
  useTutorialStore.setState({ run: null, holds: 0 })
}
