import { CloudDownload, Users, Wrench } from 'lucide-react'

import { ModalHeader } from '../../../src/components/molecules/ModalHeader'
import type { Cards } from '../../card'

export const cards = {
  ModalHeader: {
    height: 210,
    render: () => (
      <div className="flex w-[436px] flex-col gap-6">
        <ModalHeader icon={Wrench} tone="accent" title="서버 점검 중입니다" description="점검이 끝나면 자동으로 다시 열립니다" />
        <ModalHeader icon={CloudDownload} tone="accent" title="기록을 받고 있어요" description="다 받으면 창이 닫혀요" />
        <ModalHeader icon={Users} tone="accent" title="캐릭터 정보를 저장하고 있어요" />
      </div>
    ),
  },
} satisfies Cards
