// 파티 스케줄 화면이 튜토리얼을 언제 띄우는가. 목록 · 보드 · 시트의 모양은 각 부품의 테스트가 본다.
import { usePartyScheduleViewStore } from '@maple-routine/core/features/party-appointments/view-preference'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { AppointmentsScreen } from '../AppointmentsScreen'

let mockLoaded = false
jest.mock('@maple-routine/core/features/party-appointments/query', () => ({
  useParties: () => ({ parties: [], storedParties: [] }),
  usePartyAppointments: () => ({ appointments: [], stored: [], hidden: () => false, loaded: mockLoaded }),
  loadPartyAppointments: async () => [],
}))
jest.mock('@maple-routine/core/features/boss-scheduler/use-boss-schedule', () => ({ useBossSchedule: () => ({ characters: [] }) }))
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useFocusEffect: () => undefined }))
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
