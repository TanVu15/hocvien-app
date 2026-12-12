import { useEffect } from 'react'
import { Screen } from '../components/ui'
import { useClients } from '../nutrition/store/clients'
import { NutritionPage } from '../nutrition/pages/NutritionPage'

/** Trang Dinh dưỡng (chép từ PTSp), chạy trên dữ liệu học viên của app mới. */
export default function NutritionRoute() {
  const subscribe = useClients((s) => s.subscribe)
  useEffect(() => subscribe(), [subscribe])
  return (
    <Screen nav>
      <div className="nutrition px-4 pb-6 pt-[max(24px,env(safe-area-inset-top))]">
        <NutritionPage />
      </div>
    </Screen>
  )
}
