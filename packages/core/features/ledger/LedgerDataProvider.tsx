/**
 * 수익·지출 층의 **회차 주인**. 두 하위 화면(보스 수익·가계부)이 여기를 구독한다.
 *
 * 자식마다 조립하던 때 결함이 셋 났고 전부 같은 물음에서 났다. 누가 부르나(탭 재진입 시 TTL
 * 게이트 뒤로 빠졌다) · 언제 끝나나(시작 전인지 도는 중인지 몰라 실패로 그렸다) · 누가 결과를
 * 받나(가계부가 먼저 읽고 굳었다).
 *
 * 층이 드는 것은 진행률 · 모달 · 강화 범위다. 기록은 들지 않는다. 회차가 쓴 기록은 표의 판을 올리고, 그 표를 읽는
 * 쿼리(`ledgerDays` · `bossProfitPeriod`)가 무효화되어 자식이 다시 읽는다. 전에는 회차가 끝날 때 `revision` 을 올려
 * 자식이 그것을 보고 다시 읽었다.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { defaultCashbookRange, type CashbookRange } from '../cashbook/range'
import {
  collectEnhancementHistory,
  collectEnhancementRefetches,
  measureEnhancementHistory,
} from '../enhancement-history/collect'
import { datesBetween } from '../../lib/calendar'
import type { RecordNeed } from '../../lib/record-scope'
import { useRefreshProgress } from '../refresh/progress'
import { collectTodayEnhancement } from '../refresh/pull'
import { prefetchSchedules, readTrackedOcids, refreshSchedules } from '../schedule-sync/schedule-query'
import { syncScheduleWindow } from '../schedule-window/sync'
import { planScheduleWindow } from '../schedule-window/window'
import { fillRecords } from '../server-sync/fill'
import { useRecordScopeStore } from '../server-sync/scope'
import { LedgerDataContext, type LedgerDataState, type LedgerReloadPart } from './useLedgerData'

export function LedgerDataProvider(props: {
  children: React.ReactNode
}): React.JSX.Element {
  // 마운트 회차가 모달을 세울지는 **원장이 답한다**(아래 효과). 그 답이 오기 전에는 안 세운다.
  // 무조건 `filling` 으로 시작하면 탭에 들어올 때마다 스피너가 돈다.
  const [status, setStatus] = useState<LedgerDataState['status']>('idle')
  const [knownLong, setKnownLong] = useState(false)
  // 재는 동안은 막아 둔다. SQLite 한 번이고, 덧칠 회차면 그 직후에 풀린다.
  const [collecting, setCollecting] = useState(true)
  // 회차가 겹칠 수 있다(기간을 연타하면 앞 회차가 아직 돈다). 세어야 뒤 회차가 도는 중에 앞
  // 회차가 끝나며 `collecting` 을 꺼 버리지 않는다.
  const running = useRef(0)
  // 언마운트 뒤 setState 를 막는 문지기. 창 한 회차가 화면보다 오래 살 수 있다(84건).
  const alive = useRef(true)
  /** 받지 못한 요청. 화면이 자기 요청과 견줘 실패를 보인다. */
  const [failedRecords, setFailedRecords] = useState<string | null>(null)
  /** 지금 받는 요청 */
  const fillingRecords = useRef<string | null>(null)
  /** 강화를 마지막으로 모을 때의 받은 범위. 수집기는 받은 주의 날만 모은다. */
  const collectedScope = useRef(useRecordScopeStore.getState().scope)

  /** 도는 회차가 없으면 모달과 표시를 걷는다. 기간을 연타하면 앞 회차가 끝나며 뒤 회차의 표시를 꺼 버린다. */
  const settle = useCallback(() => {
    if (!alive.current || running.current > 0) return
    setStatus('ready')
    setKnownLong(false)
    setCollecting(false)
  }, [])

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  /**
   * @param parts 이 회차가 받을 것
   * @param range 강화 사용 내역을 받을 날짜 범위
   *
   * **스케줄 회차가 먼저다.** 창은 회차가 쓴 오늘 기록을 봐야 처치 날짜를 캔다. `live` 가 없는 회차(마운트 · 기간 이동)도
   * 만료된 회차만 받고 지나간다(`prefetchSchedules`). 전에는 마운트가 회차를 안 거쳐, 창 회차가 자동 기록보다 먼저
   * 후보를 읽으면 오늘 결정석에 날짜가 안 붙었다.
   *
   * **계획을 먼저 다 세우고 그 다음에 돌린다.** 창과 강화는 콜 없이 원장만 읽어 자기 할 일을 셀 수 있어서, 총합을 첫
   * 순간에 잡을 수 있다. 실행하며 각자 등록하면 바가 뒤로 간다. 스케줄 회차의 칸은 그 회차가 스스로 연다. 창 · 강화의
   * 칸이 이미 선 뒤라 바가 뒤로 가지 않는다.
   *
   * 회차를 열고 `finally` 에서 닫는다. 그래야 스케줄 회차 · 창 · 강화 중 하나가 끝나며 그 칸만 사라져 바가 중간에
   * 꺼지는 일이 없다.
   *
   * @param historyTotal 마운트와 기간 이동이 **미리 재 둔** 히스토리의 작업 수. 둘 다 그 값으로
   *   모달을 세울지 정하느라 이미 읽었다. 안 주면 여기서 잰다
   * @param onSlotsOpened 이 회차의 칸이 모두 선 순간. 앞 단계가 자기 마지막 몫을 이때 적으면 바가 뒤로 가지 않는다
   */
  const run = useCallback(
    async (parts: readonly LedgerReloadPart[], range: CashbookRange, historyTotal?: number, onSlotsOpened?: () => void) => {
      running.current += 1
      const endRound = useRefreshProgress.getState().beginRound()

      try {
        const ocids = (await readTrackedOcids().catch(() => null)) ?? []
        const hasOcids = ocids.length > 0
        const now = new Date()
        const wantsLive = parts.includes('live')
        const wantsWindow = parts.includes('window') && hasOcids
        const wantsHistory = parts.includes('enhancement')
        const dates = datesBetween(range.from, range.to)

        const [windowPlan, historyPlanned] = await Promise.all([
          wantsWindow ? planScheduleWindow(ocids, now) : Promise.resolve(null),
          wantsHistory && historyTotal === undefined
            ? measureEnhancementHistory(dates, now)
                .then((size) => size.total)
                .catch(() => 0)
            : Promise.resolve(historyTotal ?? 0),
        ])

        /**
         * 칸을 **여기서 연다**. 수집기가 나중에 같은 값을 알려도 칸이 이미 있어 두 번 안 열린다.
         *
         * @param planned 계획이 센 작업 수
         */
        const slotOf = (planned: number): ((done: number, total: number) => void) => {
          const slot = useRefreshProgress.getState().start(planned)
          return (done, total) => {
            useRefreshProgress.getState().advance(slot, done, total)
          }
        }

        const reportWindow = windowPlan === null ? null : slotOf(windowPlan.jobs.length)
        const reportHistory = wantsHistory ? slotOf(historyPlanned) : null
        onSlotsOpened?.()

        if (wantsLive) await refreshSchedules()
        else await prefetchSchedules().catch(() => undefined)

        // 창과 강화는 다른 API · 다른 표라 함께 돈다. 오늘 강화는 범위 수집이 오늘을 품으면 거기서 받는다.
        await Promise.all([
          reportWindow !== null && windowPlan !== null
            ? syncScheduleWindow(ocids, new Date(), reportWindow, windowPlan).catch(() => undefined)
            : Promise.resolve(),
          reportHistory !== null
            ? collectEnhancementHistory(dates, new Date(), reportHistory).catch(() => undefined)
            : wantsLive
              ? collectTodayEnhancement(new Date())
              : Promise.resolve(),
        ])
        // 이관이 지운 날은 화면 회차가 끝난 뒤 뒤에서 받는다. 화면이 기다리면 60일에 8분 넘게 불러오는 중으로 남았다.
        void collectEnhancementRefetches(new Date())
      } finally {
        running.current -= 1
        endRound()
      }

      settle()
    },
    [settle],
  )

  // 지금 회차가 도는 범위. 화면이 알려 주기 전에는 주간 보기의 기본값이다. 렌더에 안 쓰므로
  // state 가 아니다. state 로 두면 범위가 바뀔 때마다 층이 통째로 다시 그려진다.
  const range = useRef<CashbookRange>(defaultCashbookRange(new Date()))

  /** 당김이 부르는 자리라 여기서 `filling` 을 세워도 연쇄 렌더가 아니다. */
  const reload = useCallback(
    async (parts: readonly LedgerReloadPart[]) => {
      // 당김은 안 재고 시작한다. 오늘까지 받는 회차라 원장만 봐서는 길이를 모른다.
      setKnownLong(false)
      setStatus('filling')
      setCollecting(true)
      // 받지 못한 기간을 보는 화면이 다시 받는다.
      setFailedRecords(null)
      await run(parts, range.current)
    },
    [run],
  )

  /**
   * 지금 범위의 창과 강화를 받는다. **아직 안 받은 지난 날이 있는 범위에서만 모달을 띄운다**(사용자 지정).
   *
   * 회차가 도는 동안 화면은 아무 값도 안 그린다. 이미 받아 둔 범위면 그 시간이 몇십 밀리초라
   * 눈에 안 띄지만, 처음 여는 달은 93콜이 끝날 때까지 빈 격자와 `0` 이 서 있는다.
   *
   * 재는 것은 콜이 아니라 원장이라 SQLite 한 번이다. 그 한 번이 두 가지를 함께 준다. 모달을
   * 띄울지(`hasPast`)와 **진행 바의 분모**(`total`)다. 분모를 안 넘기면 바가 모달보다 늦게 뜬다.
   *
   * 못 읽으면 **안 띄운다**. 안 뜨는 모달보다 안 걷히는 모달이 나쁘다.
   */
  const collectRange = useCallback(async (onSlotsOpened?: () => void) => {
    const next = range.current
    collectedScope.current = useRecordScopeStore.getState().scope
    setCollecting(true)
    const size = await measureEnhancementHistory(datesBetween(next.from, next.to), new Date()).catch(() => null)
    // 재는 사이에 또 옮겼으면 이 답은 다른 범위의 것이다.
    if (size?.hasPast === true && range.current === next) {
      // 이미 쟀으므로 모달이 400ms 를 더 끌 이유가 없다.
      setKnownLong(true)
      setStatus('filling')
    }
    // 잰 값을 넘긴다. 안 넘기면 바가 모달보다 늦게 뜬다.
    await run(['window', 'enhancement'], next, size?.total, onSlotsOpened)
  }, [run])

  const requestDateRange = useCallback(
    (next: CashbookRange) => {
      // 같은 범위를 두 번 말하는 것이 정상이다. 화면이 다시 그릴 때마다 부른다.
      if (next.from === range.current.from && next.to === range.current.to) return
      range.current = next
      void collectRange()
    },
    [collectRange],
  )

  /**
   * 서버에서 받지 않은 주와 묶음을 받는다. 받은 뒤 늘어난 주의 강화까지 모은 다음에 모달을 걷는다. 먼저 걷으면 지출이 모자란 값이
   * 한 번 보인다.
   *
   * 길이를 몰라도 모달을 곧장 세운다. 화면에 그릴 것이 하나도 없다.
   */
  const requestRecords = useCallback(
    (need: RecordNeed | null) => {
      const outdated = (): boolean => collectedScope.current !== useRecordScopeStore.getState().scope
      if (need === null) {
        // 받는 중이면 그 요청이 끝나며 모은다.
        if (fillingRecords.current === null && outdated()) void collectRange()
        return
      }
      const key = JSON.stringify(need)
      if (fillingRecords.current === key) return
      fillingRecords.current = key
      running.current += 1
      const endRound = useRefreshProgress.getState().beginRound()
      setFailedRecords(null)
      setCollecting(true)
      setKnownLong(true)
      setStatus('filling')
      void (async () => {
        try {
          const slot = useRefreshProgress.getState().start(null)
          // 다 받은 것은 이어서 모을 강화의 칸이 선 뒤에 적는다. 먼저 적으면 다 찬 바가 그 칸이 서는 순간 뒤로 간다.
          let complete = (): void => undefined
          const received = await fillRecords(need, (done, total) => {
            const report = (): void => useRefreshProgress.getState().advance(slot, done, total)
            if (done < total) report()
            else complete = report
          }).then(
            () => true,
            () => false,
          )
          if (fillingRecords.current === key) fillingRecords.current = null
          if (!alive.current) return
          if (!received) setFailedRecords(key)
          if (outdated()) await collectRange(complete)
        } finally {
          running.current -= 1
          endRound()
          settle()
        }
      })()
    },
    [collectRange, settle],
  )

  /**
   * 마운트는 **창과 강화**를 받는다. 강화를 여기서 빼면 가계부를 처음 누르는 순간 한 달치
   * 수집이 시작돼 없던 자리에 모달이 하나 더 선다(사용자 지정 `보스 수익의 당김에서만 빼자`).
   *
   * **기간 이동과 같은 판정을 쓴다.** 층은 수익·지출을 떠날 때 언마운트되므로 마운트가 곧
   * 탭 재진입이다. 무조건 모달을 세우면 방문할 때마다 스피너가 돈다(사용자 보고).
   *
   * 오늘 칸은 굳을 수 없어 어느 회차에나 들지만, 그 회차의 기기 DB 는 지난 방문의 값을 이미
   * 들고 있다. 그래서 **모달도 안 세우고 화면도 안 막는다**. 조회는 뒤에서 돌고 끝나면 쓴 기록의 판이 올라 자식의
   * 쿼리가 갈아 끼운다.
   *
   * 재는 것은 콜이 아니라 원장이라 SQLite 한 번이다. 잰 값을 회차에 넘겨야 원장을 두 번 안 읽는다.
   *
   * 못 읽으면 **안 띄우고 안 막는다**. 못 읽는 회차는 어차피 그릴 것을 못 가져온다.
   */
  useEffect(() => {
    void (async () => {
      const size = await measureEnhancementHistory(
        datesBetween(range.current.from, range.current.to),
        new Date(),
      ).catch(() => null)

      // 재는 사이에 탭을 떠났으면 여기서 멈춘다. 없는 화면을 위해 조회를 낼 이유가 없다.
      if (!alive.current) return

      if (size?.hasPast === true) {
        // 이미 쟀으므로 모달이 400ms 를 더 끌 이유가 없다.
        setKnownLong(true)
        setStatus('filling')
      } else if (fillingRecords.current === null) {
        // 서버에서 기록을 받는 중이면 그 받기가 끝나며 푼다.
        setCollecting(false)
      }

      await run(['window', 'enhancement'], range.current, size?.total)
    })()
  }, [run])

  const value = useMemo(
    () => ({ status, knownLong, collecting, reload, requestDateRange, requestRecords, failedRecords }),
    [status, knownLong, collecting, reload, requestDateRange, requestRecords, failedRecords],
  )

  return <LedgerDataContext.Provider value={value}>{props.children}</LedgerDataContext.Provider>
}
