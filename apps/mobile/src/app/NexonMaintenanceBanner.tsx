/**
 * 넥슨이 점검 중일 때 넥슨 데이터를 읽는 화면의 머리글 바로 아래에 서는 띠 한 줄. 점검이 아니면 아무것도 안 그린다.
 *
 * **무엇이 점검 중인지는 이 띠로만 알린다.** 실패가 난 자리마다 같은 말을 되풀이하면 화면이 실패 문구로 채워진다. 점검 때문에 정보가
 * 비는 자리에는 언제 채워지는지만 적는다. 결산 줄(`SettlementBanner`)과 같은 자리 · 같은 모양 · 같은 색이고, 둘이 함께 서면 결산 줄
 * 아래에 선다.
 *
 * **누르는 자리가 둘이다.** `X` 는 닫고, 그 밖의 자리는 FAQ 시트를 연다. 다시 시도는 두지 않는다. 점검은 기다리는
 * 것 말고는 할 일이 없다. 닫으면 이번 점검 동안 모든 화면에서 내려간다(`features/nexon-maintenance/store`).
 *
 * @see docs/foundation/error-resilience.md 실패마다 하는 일
 */
import { WrenchIcon } from '../components/atoms'
import { InfoStrip } from '../components/molecules/InfoStrip/InfoStrip'
import { FaqSheet } from '../components/organisms/FaqSheet/FaqSheet'
import { usePageState } from '@maple-routine/core/features/page-visit/page-state'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { MAINTENANCE_BANNER_DETAIL, MAINTENANCE_BANNER_TITLE } from '@maple-routine/core/features/nexon-maintenance/copy'
import { useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'

export function NexonMaintenanceBanner(props: { testID: string }): React.JSX.Element | null {
  const scope = useNexonMaintenanceStore((state) => state.scope)
  const dismiss = useNexonMaintenanceStore((state) => state.dismiss)
  const [faqOpen, setFaqOpen] = usePageState(false)
  const faq = useFaqSheet('nexon-maintenance')

  if (scope === null) return null

  return (
    <>
      <InfoStrip
        testID={props.testID}
        tone="settlement"
        icon={WrenchIcon}
        title={MAINTENANCE_BANNER_TITLE[scope]}
        detail={MAINTENANCE_BANNER_DETAIL}
        infoLabel="점검이 무엇인지 보기"
        onPressInfo={() => setFaqOpen(true)}
        infoDisabled={faq === null}
        closeLabel="점검 안내 닫기"
        onClose={dismiss}
      />

      {faqOpen && faq !== null && (
        <FaqSheet title={faq.title} items={faq.items} onClose={() => setFaqOpen(false)} />
      )}
    </>
  )
}
