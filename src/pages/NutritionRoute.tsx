import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { Screen, TopBar } from '../components/ui'
import { useUid } from '../lib/auth'
import { useClient } from '../lib/db'
import { useClients } from '../nutrition/store/clients'
import { NutritionPage } from '../nutrition/pages/NutritionPage'

/** Dinh dưỡng của một học viên (chép từ PTSp), mở từ hồ sơ học viên. */
export default function NutritionRoute() {
  const { id = '' } = useParams()
  const uid = useUid()
  const { data: c } = useClient(uid, id)
  const subscribe = useClients((s) => s.subscribe)
  useEffect(() => subscribe(), [subscribe])
  return (
    <Screen>
      <TopBar back={`/hoc-vien/${id}`} title={c ? `Dinh dưỡng · ${c.name}` : 'Dinh dưỡng'} />
      <div className="nutrition px-4 pb-8">
        <NutritionPage key={id} clientId={id} />
      </div>
    </Screen>
  )
}
