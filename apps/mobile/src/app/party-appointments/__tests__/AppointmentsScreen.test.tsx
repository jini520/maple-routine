// 파티 스케줄 화면이 튜토리얼을 언제 띄우는가. 목록 · 보드 · 시트의 모양은 각 부품의 테스트가 본다.
import { usePartyAppointmentOpenStore } from '@maple-routine/core/features/party-appointments/open-request'
import { usePartyScheduleViewStore } from '@maple-routine/core/features/party-appointments/view-preference'
import { act } from '@testing-library/react-native'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { AppointmentsScreen } from '../AppointmentsScreen'

let mockLoaded = false
let mockLoad = async (): Promise<never[]> => []
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  useParties: () => ({ parties: [], storedParties: [], loaded: true }),
  usePartyAppointments: () => ({ appointments: [], stored: [], hidden: () => false, loaded: mockLoaded }),
  loadPartyAppointments: () => mockLoad(),
}))
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({ useBossSchedule: () => ({ characters: [] }) }))
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]),
}))
jest.mock('../../../hooks/useScreenNavigation', () => ({ useScreenNavigation: () => ({ navigate: jest.fn() }) }))
jest.mock('../AppointmentSheet', () => ({ AppointmentSheet: () => null }))
const mockTutorial = jest.fn<void, [string, { ready: boolean }]>()
jest.mock('../../tutorial/use-screen-tutorial', () => ({
  useScreenTutorial: (page: string, state: { ready: boolean }) => mockTutorial(page, state),
}))

it('튜토리얼은 보기와 스케줄을 모두 읽은 뒤에 뜬다', async () => {
  usePartyScheduleViewStore.setState({ view: 'list', loaded: true })
  const loading = await renderOverlay(<AppointmentsScreen />)
  expect(mockTutorial).toHaveBeenLastCalledWith('party-schedule', { ready: false })
  await loading.unmount()

  mockLoaded = true
  await renderOverlay(<AppointmentsScreen />)
  expect(mockTutorial).toHaveBeenLastCalledWith('party-schedule', { ready: true })
})

// 알림을 눌러 앱을 켜면 목록은 그려졌는데 열 시트를 아직 못 정한 때가 있다. 그때 시작하면 튜토리얼이 시트를 덮는다.
it('알림이나 today 가 연 시트가 있으면 닫은 뒤에 뜬다', async () => {
  usePartyScheduleViewStore.setState({ view: 'list', loaded: true })
  usePartyAppointmentOpenStore.setState({ create: 'once' })
  mockLoaded = true
  let finish = (): void => undefined
  mockLoad = () => new Promise((resolve) => (finish = () => resolve([])))
  mockTutorial.mockClear()
  await renderOverlay(<AppointmentsScreen />)
  await act(async () => finish())
  expect(mockTutorial.mock.calls.map(([, { ready }]) => ready)).not.toContain(true)
})
