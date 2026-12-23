/**
 * 사냥 계산기 · 핸즈의 메소 획득량 칸. 두 폼이 같은 읽기 · 치기 · 동기화 규칙을 쓰도록 한 자리에 둔다.
 *
 * 칸에 드는 값은 캐릭터 메소 획득량이고, 아이템 · 핸즈 혜택은 폼이 그 위에 더한다. 캐릭터를 고른 뒤에는 읽은 값이든 아니든 늘 칠 수 있다.
 * 새 기록에서 친 값은 넥슨 값이 그보다 커질 때까지 캐릭터마다 남는다. 남길지 지울지는 저장할 때 시트의 상태로 넘긴다.
 */
import { useRef, useState } from 'react'

import type { TypedMesoRates } from '../../storage/typed-meso-rates'
import type { MesoRateLoad } from './meso-rate'
import type { IncomeSheetState, TypedMesoRateChange } from './records'

/** 메소 획득량 칸이 받는 것. 화면이 읽어서 넘긴다 */
export interface MesoRateSources {
  /** 캐릭터의 메소 획득량을 읽는 함수. 폼은 `nexon/` 도 `storage/` 도 모른다 */
  readonly loadMesoRate: (ocid: string) => Promise<MesoRateLoad>
  /** 캐릭터별 친 메소 획득량 */
  readonly typedMesoRates: TypedMesoRates
}

/** 넥슨 값과 친 값 가운데 칸에 세울 값. 넥슨 값이 친 값보다 크면 친 값을 지운다. 한 번 친 값이 그 뒤에 오른 세팅을 가리지 않게 한다 */
function chosenMesoRate(load: MesoRateLoad, typed: number | undefined): { percent: number | null; clears: boolean } {
  if (typed === undefined) return { percent: load.percent, clears: false }
  if (load.kind === 'read' && load.percent > typed) return { percent: load.percent, clears: true }
  return { percent: typed, clears: false }
}

/**
 * 메소 획득량 칸의 값 · 치기 · 동기화와 저장할 때 친 값에 할 일.
 *
 * @param ocid 지금 고른 캐릭터. 동기화가 이 캐릭터의 값을 다시 읽는다
 * @param editing 고쳐 연 기록인가. 그 기록을 치거나 동기화해도 친 값은 바꾸지 않는다. 지난 기록을 고치는 일이 다음 새 기록의 값을 바꾸면 안 된다
 * @param recorded 고쳐 연 기록에 적힌 그때의 값. 지금 값으로 다시 재면 옛 기록의 금액이 열 때마다 달라진다
 * @example const mesoRate = useMesoRateField(ocid, editing !== undefined, detail?.mesoRate ?? null, options)
 */
export function useMesoRateField(ocid: string | null, editing: boolean, recorded: number | null, options: MesoRateSources) {
  const [loading, setLoading] = useState(false)
  /** 칸의 캐릭터 메소 획득량. 지우는 중간 상태가 있어 숫자가 아니라 글자로 든다 */
  const [text, setText] = useState(recorded === null ? '' : String(recorded))
  /** 저장할 때 친 값에 할 일. 친 값을 쓰는 동안과 넥슨 값을 따르는 동안은 그대로 둔다 */
  const [change, setChange] = useState<'keep' | 'set' | 'clear'>('keep')
  /** 마지막으로 요청한 캐릭터. 먼저 부른 응답이 늦게 오면 남의 메획이 금액에 박힌다. 그 값은 곧 금액이다 */
  const request = useRef<string | null>(ocid)

  /** 읽는 중에는 0 이라 없는 숫자를 미리 확신 있게 적지 않는다 */
  const percent = loading ? 0 : /^\d+$/.test(text) ? Number(text) : 0
  const typedMesoRate: TypedMesoRateChange | undefined =
    editing || change === 'keep' ? undefined : change === 'set' ? { kind: 'set', percent } : { kind: 'clear' }
  const sheet: IncomeSheetState = typedMesoRate === undefined ? {} : { typedMesoRate }

  /** 넥슨 값을 읽어 `settle` 로 칸에 세운다. 못 읽어 던지면 마지막 성공값도 없이 못 읽은 것으로 본다 */
  function load(next: string, settle: (loaded: MesoRateLoad) => void): void {
    request.current = next
    setLoading(true)
    const done = (loaded: MesoRateLoad) => {
      // 늦게 온 남의 응답은 버린다.
      if (request.current !== next) return
      setLoading(false)
      settle(loaded)
    }
    void options.loadMesoRate(next).then(done, () => done({ kind: 'fallback', percent: null }))
  }

  /** 캐릭터를 고르면 그 캐릭터의 값을 넥슨 값과 친 값으로 고른다. 캐릭터가 없으면 읽을 대상이 없어 빈 칸이다 */
  function loadFor(next: string | null): void {
    setChange('keep')
    setText('')
    if (next === null) {
      request.current = null
      setLoading(false)
      return
    }
    load(next, (loaded) => {
      const chosen = chosenMesoRate(loaded, options.typedMesoRates[next])
      setText(chosen.percent === null ? '' : String(chosen.percent))
      if (chosen.clears) setChange('clear')
    })
  }

  /** 넥슨 값을 다시 읽어 칸에 세운다. 친 값을 넘어 넥슨 값을 따르게 하고, 못 읽으면 마지막 성공값, 그것도 없으면 칸의 값을 둔다 */
  function sync(): void {
    if (ocid === null) return
    load(ocid, (loaded) => {
      if (loaded.percent !== null) setText(String(loaded.percent))
      setChange('clear')
    })
  }

  /** 사람이 친 값. 새 기록이면 저장할 때 그 캐릭터의 친 값으로 남는다 */
  function set(next: string): void {
    setText(next)
    setChange('set')
  }

  return {
    /** 화면이 그리는 칸. 읽는 동안은 `…` 이고 누를 수 없다 */
    field: { loading, text, set, sync },
    loadFor,
    percent,
    /** 저장할 때 시트의 상태로 넘긴다 */
    sheet,
  }
}
