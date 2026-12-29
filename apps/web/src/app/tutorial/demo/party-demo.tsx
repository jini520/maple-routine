/** 데모 화면 가운데 파티 스케줄과 파티 시간 정하기 */
import { DEMO_CHARACTERS } from '@maple-routine/core/features/tutorial/demo/characters'
import { DEMO_PARTY, demoParties, demoSheetSeed } from '@maple-routine/core/features/tutorial/demo/party'
import type { AppointmentsScene, PartyTimeScene } from '@maple-routine/core/features/tutorial/demo/scenes'

import { PartyTimeButton } from '../../../components/molecules/PartyTimeButton'
import type { AppointmentCharacter } from '../../../components/organisms/AppointmentBossList'
import { AppointmentModal } from '../../../components/organisms/AppointmentModal'
import { PartyTimeModal } from '../../../components/organisms/PartyTimeModal'
import { AppointmentsView } from '../../appointments/appointments-view'
import { DemoPage } from './demo-page'
import { noop } from './demo-props'

const CHARACTERS: ReadonlyMap<string, AppointmentCharacter> = new Map(
  DEMO_CHARACTERS.map(({ ocid, name, imageUrl, worldKey }) => [ocid, { name, imageUrl, worldKey }]),
)

export function AppointmentsDemo({ scene, now }: { readonly scene: Pick<AppointmentsScene, 'dial' | 'repeated' | 'saved' | 'decided' | 'once'>; readonly now: Date }) {
  const { appointments, repeated, decided, once, weekStart } = demoParties(now)
  return (
    <DemoPage pathname="/appointments">
      <AppointmentsView
        faq={null}
        appointments={[...appointments, ...(scene.repeated ? [repeated] : []), ...(scene.decided ? [decided] : []), ...(scene.once ? [once] : [])]}
        characters={CHARACTERS}
        view="list"
        nowMs={now.getTime()}
        weekStart={weekStart}
        partyTime={scene.saved ? <PartyTimeButton undecided={scene.decided ? 0 : 1} onClick={noop} /> : null}
        menuOpened={scene.dial}
        onSelectView={noop}
        onSelectWeek={noop}
        onPressOccurrence={noop}
        onCreate={noop}
      />
    </DemoPage>
  )
}

/** 파티 스케줄 창이 읽는 약속과 파티 */
function bookOf(now: Date) {
  const appointments = [...demoParties(now).appointments]
  return { appointments, stored: appointments, hidden: () => false, parties: [], storedParties: [] }
}

/** 파티 스케줄을 추가하는 창. 좁은 폭은 본문 자리에 선다 */
export function AppointmentSheetDemo({ sheet, now }: { readonly sheet: NonNullable<AppointmentsScene['sheet']>; readonly now: Date }) {
  const seed = demoSheetSeed(sheet, now)
  return (
    <AppointmentModal
      // 창은 적어 둔 값을 처음에만 읽는다.
      key={JSON.stringify(sheet)}
      repeats={sheet.kind !== 'once'}
      initialDraft={seed.draft}
      initialStep={seed.step}
      pickedOpened={seed.editing}
      party={bookOf(now)}
      pickerSource={seed.source}
      characters={CHARACTERS}
      onClose={noop}
    />
  )
}

/** 이번 주 파티 시간의 목록과 한 파티의 시간을 정하는 창. 좁은 폭은 본문 자리에 선다 */
export function PartyTimeDemo({ scene, now }: { readonly scene: PartyTimeScene; readonly now: Date }) {
  const { weekStart, decided, occurrence } = demoParties(now)
  if (scene.sheet === null) {
    return (
      <PartyTimeModal
        parties={[DEMO_PARTY]}
        stored={scene.decided ? [decided] : []}
        characters={CHARACTERS}
        weekStart={weekStart}
        onChangeWeek={noop}
        onSelect={noop}
        onClose={noop}
      />
    )
  }
  return (
    <AppointmentModal
      key={scene.sheet}
      timeTarget={{ party: DEMO_PARTY, occurrence: scene.sheet === 'filled' ? occurrence : null, weekStart }}
      party={bookOf(now)}
      pickerSource={demoSheetSeed(null, now).source}
      characters={CHARACTERS}
      onClose={noop}
    />
  )
}
