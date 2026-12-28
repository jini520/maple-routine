import { create } from 'zustand'
import { getTrackedCharacterOcids } from '../../storage/character-selection'
import { getTrackingMode, setTrackingMode, type TrackingMode } from '../../storage/tracking-mode'
import { SAVE_ROUTES } from '../manual-save/routes'
import { runManualSave } from '../manual-save/run'
import { readManualSeedsOnModeSwitch, writeManualSeeds } from './seed'

export interface TrackingModeStore {
  mode: TrackingMode
  restoreFromStorage(): Promise<void>
  /**
   * 모드를 바꾼다. 수동으로 바꾸면 추적 캐릭터 모두의 목록을 넥슨의 스케줄로 채워 같은 저장에 싣는다. 서버가 받지 않으면 던지고
   * 모드도 목록도 그대로다.
   *
   * @returns 스케줄을 못 읽어 목록을 못 채운 캐릭터 수. 모드와 읽은 캐릭터의 목록은 저장됐다
   */
  setMode(mode: TrackingMode): Promise<{ unseeded: number }>
}

export const useTrackingModeStore = create<TrackingModeStore>()((set, get) => ({
  mode: 'auto',

  async restoreFromStorage() {
    // 미선택(null)이어도 화면 동작은 자동이다. 골랐는가 를 구분해야 하는 곳은 온보딩 게이트뿐이고
    // 거기서는 저장 값을 직접 읽는다.
    set({ mode: (await getTrackingMode()) ?? 'auto' })
  },

  // auto → manual 전환 순간, 그 시점에 추적 중인 캐릭터 전원을 일괄 시드한다. 반환 Promise 는
  // 서버가 저장을 받은 뒤에만 resolve 된다. 호출부가 그것을 await 하며 로딩을 유지한다. 못 채운 캐릭터가 있어도
  // 모드는 수동으로 저장한다. 채운 캐릭터는 수동으로 쓸 수 있다.
  //
  // 일괄은 목록 전체를 한 번에 넘기는 것이다. 캐릭터마다 시드를 동시에 부르면 단일 비행에
  // 서로 합류해 전원이 첫 캐릭터의 스케줄로 시드된다.
  async setMode(mode: TrackingMode) {
    // 넥슨에서 읽는 일은 저장 앞이다. 저장은 서버 답을 기다리는 동안 기기 DB 의 트랜잭션을 열어 둔다.
    const { seeds, unseeded } =
      mode === 'manual' && get().mode !== 'manual'
        ? await readManualSeedsOnModeSwitch((await getTrackedCharacterOcids()) ?? [])
        : { seeds: [], unseeded: 0 }
    await runManualSave(SAVE_ROUTES.settingsTrackingMode, async (session) => {
      await setTrackingMode(mode, session)
      await writeManualSeeds(seeds, session)
    })
    set({ mode })
    return { unseeded }
  },
}))
