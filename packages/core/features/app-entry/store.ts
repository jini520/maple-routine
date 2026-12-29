/**
 * 앱 진입 게이트. 지금 어느 화면이 서 있는가 하나를 든다.
 *
 * **인증과 축이 다르다.** 로그인 여부는 `features/auth` 가 들고, 이 스토어는 그 위에 캐릭터를
 * 골랐는가를 더해 화면을 정한다. 축을 하나로 합치면 넥슨 프렌즈 승급으로 로그인 방식이 바뀔 때
 * 캐릭터 설정 단계까지 같은 열거형에서 함께 흔들린다.
 *
 * **부르는 방향은 한쪽이다.** `features/auth` 가 로그인·로그아웃 뒤 이 스토어를 부른다. 이쪽에서
 * 인증을 부르지 않는다.
 */
import { create } from 'zustand'

import { getTrackedCharacterOcids, setCharacterSelection } from '../../storage/character-selection'
import { getDataStartDate, setDataStartOnboardingPending } from '../../storage/data-start-date'
import { setMvpOnboardingPending } from '../../storage/mvp-grade-prefs'
import type { MapleAccount } from '../../types'
import { useCharacterSelectionStore } from '../character-selection/store'
import { useDataStartDateStore } from '../data-start-date/store'
import { SAVE_FAILED } from '../manual-save/copy'
import { SAVE_ROUTES } from '../manual-save/routes'
import { isSaveRejected, runManualSave } from '../manual-save/run'
import { needsMvpOnboarding } from '../mvp-grade/onboarding'
import { queryClient } from '../query/client'
import { queryKeys } from '../query/keys'
import { seedRememberedLevels } from '../cashbook/remembered-levels'
import { restoreRecordScope } from '../server-sync/scope'
import { useToastStore } from '../toast/store'
import { readManualSeeds, writeManualSeeds, type ManualSeed } from '../tracking-mode/seed'
import { useTrackingModeStore } from '../tracking-mode/store'
import { deriveEntryStage, type EntryStage } from './stage'
import { askNotificationPermissionOnce } from '../notice/permission-gate'

export interface AppEntryState {
  stage: EntryStage
  /** 저장소에서 단계를 읽었는지. 읽기 전의 `stage` 는 실제 단계가 아닌 첫 값 */
  resolved: boolean
  /**
   * 부팅이 온보딩 중간에서 멈춘 것을 찾았을 때 그 단계. 로그인 화면이 받아 그 단계까지 스택을 다시 놓고 지운다.
   * 온보딩은 뒤로 갈 수 있는 한 스택이라 그 화면 하나만 세우면 돌아갈 곳이 없다.
   */
  resumeTo: EntryStage | null
  /**
   * 캐릭터 설정 뒤에 기록 시작일을 묻는가. 로그인 뒤 받기에서 서버 값이 온 사람에게는 묻지 않는다. MVP 등급 확인의 버튼이 이것으로
   * `다음` 과 `시작하기` 를 가른다. 마지막 단계가 `시작하기` 를 쓴다
   */
  asksDataStartDate: boolean
}

/** 부팅 직후. 저장소를 아직 안 읽었으므로 가장 앞 단계에 선다. */
export const initialAppEntryState: AppEntryState = { stage: 'signIn', resolved: false, resumeTo: null, asksDataStartDate: true }

export interface AppEntryStore extends AppEntryState {
  /** 부팅. 저장된 값에서 단계를 파생한다. */
  resolveFromStorage(): Promise<void>
  /** 로그인 직후. 저장된 목록이 이 키의 것인지까지 본다. */
  resolveAfterSignIn(accounts: MapleAccount[]): Promise<void>
  /**
   * 고른 캐릭터와 대표를 저장하고 다음 단계로 간다. 앱에서 직접 체크하는 모드면 저장한 캐릭터 전원의 목록을 넥슨에서 먼저 읽어
   * 같은 요청에 싣는다. 서버가 받지 않으면 아무것도 남기지 않고 실패 문구를 띄운 뒤 던진다. 단계는 그대로다.
   * 등급을 물을 메이플 ID 가 있으면 `mvpGrade`, 없고 기록 시작일을 물으면 `dataStartDate`, 둘 다 아니면 앱을 연다. 다음 단계를
   * 돌려준다(화면이 그 화면을 민다).
   *
   * @param representativeOcid 고른 대표. 고르지 않았으면 `null`
   * @param onSeedStart 넥슨에서 목록을 읽기 시작할 때 한 번. 화면이 대기 표시를 CTA 에서 전체 화면으로
   *   바꾸는 신호다. 자동 모드에서는 읽지 않아 안 불린다.
   */
  completeCharacterSetup(ocids: string[], representativeOcid: string | null, onSeedStart?: () => void): Promise<EntryStage>
  /** 온보딩 MVP 등급 화면의 `다음` · `시작하기` 뒤. 표시를 지우고 기록 시작일 단계나 앱으로 간다. 다음 단계를 돌려준다. */
  finishMvpOnboarding(): Promise<EntryStage>
  /** 온보딩 기록 시작일 화면의 `시작하기` 뒤. 고른 날을 적고 표시를 지운 뒤 앱을 연다. */
  finishDataStartOnboarding(startDateKey: string): Promise<void>
  /** 로그인 화면이 `resumeTo` 까지 스택을 다시 놓은 뒤 지운다. */
  consumeResume(): void
  /** 로그아웃. 화면을 로그인으로 되돌린다. */
  reset(): void
}

/** 온보딩 중간에서 멈추면 그 단계까지 스택을 다시 놓는 단계 */
const RESUMED_STAGES: readonly EntryStage[] = ['characterSetup', 'mvpGrade', 'dataStartDate']

export const useAppEntryStore = create<AppEntryStore>()((set) => ({
  ...initialAppEntryState,

  async resolveFromStorage() {
    const stage = await deriveEntryStage()
    // 화면이 서기 전에 읽는다. 늦으면 받지 않은 달을 기록이 없는 달로 그린다.
    await restoreRecordScope()
    set({
      stage,
      resolved: true,
      resumeTo: RESUMED_STAGES.includes(stage) ? stage : null,
      asksDataStartDate: await readAsksDataStartDate(),
    })
  },

  async resolveAfterSignIn(accounts) {
    const stage = await deriveEntryStage()

    // setApiKey 직후라 정상적으로는 올 수 없다. 방어적으로 캐릭터 설정에 떨어뜨린다.
    if (stage === 'signIn') {
      set({ stage: 'characterSetup' })
      return
    }

    // 계정을 고르지 않으므로 대조할 저장된 계정이 없다. 가드의 목적은 그대로다(남의 계정 키로
    // 이전 목록을 쓰게 두지 않는다). 같은 응답으로 추적 ocid 를 대조한다.
    //
    // 지킬 목록이 없으면 판정 대상 자체가 없다.
    const trackedOcids = (await getTrackedCharacterOcids()) ?? []
    if (trackedOcids.length === 0) {
      set({ stage })
      return
    }

    // 계정을 넘어 고르는 것이 이 설계의 본론이라, 겹치는 ocid가 어느 계정에 있는지는 묻지 않는다.
    const ocidsInResponse = new Set(
      accounts.flatMap((candidate) => candidate.characters.map((character) => character.ocid)),
    )
    if (trackedOcids.some((ocid) => ocidsInResponse.has(ocid))) {
      set({ stage })
      return
    }

    // 하나도 없다. 이 키는 다른 넥슨 계정의 것이다. 캐릭터부터 다시 고르게 한다.
    set({ stage: 'characterSetup' })
  },

  async completeCharacterSetup(ocids, representativeOcid, onSeedStart) {
    // 넥슨에서 읽는 일은 저장 앞이다. 못 읽은 캐릭터는 목록 없이 저장한다.
    let seeds: ManualSeed[] = []
    if (useTrackingModeStore.getState().mode === 'manual') {
      onSeedStart?.()
      seeds = (await readManualSeeds(ocids)).seeds
    }
    try {
      // 목록 · 대표 · 수동 목록은 한 요청으로 가서 함께 남는다.
      await runManualSave(SAVE_ROUTES.characterSetup, async (session) => {
        await setCharacterSelection(ocids, representativeOcid, session)
        await writeManualSeeds(seeds, session)
      })
    } catch (error) {
      if (!isSaveRejected(error)) useToastStore.getState().showError(SAVE_FAILED)
      throw error
    }
    // today 는 선택 스토어의 대표를 그린다.
    await useCharacterSelectionStore.getState().reloadRepresentative()

    // 처음 고른 캐릭터의 심볼 · 헥사 레벨을 기억해 둔다. 가계부 폼의 곁가지라 기다리지 않는다.
    void seedRememberedLevels(ocids)

    // 온보딩도 캐릭터를 고르는 자리다. 게이트가 한 번만 통과시키므로 두 경로에 다 달아도
    // 팝업은 한 번뿐이고, 어느 쪽으로 들어온 사용자든 그 한 번을 받는다.
    void askNotificationPermissionOnce()

    // 캐릭터 설정 화면이 빈 목록을 캐시에 읽어 두었고, 그 캐시는 다시 읽지 않는다. 덮지 않으면 앱이 열려도 today 가
    // 빈 목록을 본다. 저장 뒤에 덮는다. 덮는 순간 화면이 수동 목록을 읽는데, 저장 전이면 빈 목록이 선다.
    queryClient.setQueryData(queryKeys.trackedOcids(), ocids)

    const asksDataStartDate = await readAsksDataStartDate()
    set({ asksDataStartDate })

    // 표시를 먼저 적는다. 그 사이 앱이 꺼져도 다시 켤 때 MVP 화면부터 잇는다.
    if (await needsMvpOnboarding()) {
      await setMvpOnboardingPending(true)
      set({ stage: 'mvpGrade' })
      return 'mvpGrade'
    }
    // MVP 화면에서 로그인까지 되돌아가 다른 캐릭터를 골랐을 수 있다. 앞서 적은 표시가 남으면 다음 부팅이 MVP 화면을 세운다.
    await setMvpOnboardingPending(false)
    return enterDataStartStage(asksDataStartDate)
  },

  async finishMvpOnboarding() {
    // 이 단계의 표시를 먼저 켠다. 둘 다 꺼진 사이에 앱이 꺼지면 다음 부팅이 기록 시작일 단계를 건너뛴다.
    const stage = await enterDataStartStage(await readAsksDataStartDate())
    await setMvpOnboardingPending(false)
    return stage
  },

  async finishDataStartOnboarding(startDateKey) {
    await useDataStartDateStore.getState().apply(startDateKey, new Date())
    await setDataStartOnboardingPending(false)
    set({ stage: 'ready' })
  },

  consumeResume() {
    set({ resumeTo: null })
  },

  reset() {
    set({ stage: 'signIn' })
  },
}))

/**
 * 기록 시작일을 묻는가. 값이 없을 때만 묻는다. 로그인 화면이 서버의 기록을 받은 뒤라 다른 기기에서 고른 값이 있으면 이미 기기에 있고,
 * 다른 사람으로 로그인하면 받기가 앞 사람의 설정을 비우므로 남은 값도 이 사람의 것이다.
 */
async function readAsksDataStartDate(): Promise<boolean> {
  return (await getDataStartDate().catch(() => null)) === null
}

/** 기록 시작일을 물으면 표시를 켜고 그 단계로, 아니면 표시를 지우고 앱을 연다. */
async function enterDataStartStage(asks: boolean): Promise<EntryStage> {
  const stage: EntryStage = asks ? 'dataStartDate' : 'ready'
  await setDataStartOnboardingPending(asks)
  useAppEntryStore.setState({ stage })
  return stage
}
