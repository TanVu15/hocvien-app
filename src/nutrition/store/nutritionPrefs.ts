import { useEffect, useState } from 'react'
import { useClients } from '@/store/clients'
import { LOCAL_KEYS, loadLocal, saveLocal } from '@/lib/localdb'
import type { MealPortion, MealSwap } from '@/types'

const EMPTY_PICKS: string[] = []
const EMPTY_SWAPS: MealSwap[] = []
const EMPTY_PORTIONS: MealPortion[] = []

/**
 * Lựa chọn dinh dưỡng của một học viên: món quen + món đã đổi trên thực đơn.
 *
 * - Có học viên → lưu trong hồ sơ học viên (Firestore khi đã cấu hình), nên máy
 *   nào mở cũng thấy; onSnapshot của store clients tự đẩy thay đổi về.
 * - Khách nhập tay (không có hồ sơ) → chỉ còn cách lưu trên thiết bị.
 *
 * Trước đây cả hai mục chỉ nằm trong localStorage; lần đầu mở học viên chưa có
 * dữ liệu trên hồ sơ thì chép bản cục bộ lên một lần rồi xoá bản cục bộ.
 */
export function useNutritionPrefs(clientId?: string) {
  const client = useClients((s) => (clientId ? s.getById(clientId) : undefined))
  const setPrefs = useClients((s) => s.setNutritionPrefs)
  const prefs = client?.nutritionPrefs

  // --- Khách nhập tay: localStorage ---
  const [manualPicks, setManualPicks] = useState(() =>
    loadLocal<string>(LOCAL_KEYS.corePicks('manual')),
  )
  const [manualSwaps, setManualSwaps] = useState(() =>
    loadLocal<MealSwap>(LOCAL_KEYS.mealSwaps('manual')),
  )
  const [manualPortions, setManualPortions] = useState(() =>
    loadLocal<MealPortion>(LOCAL_KEYS.mealPortions('manual')),
  )

  // --- Chép dữ liệu cục bộ cũ lên hồ sơ, một lần ---
  useEffect(() => {
    if (!client) return
    const patch: { corePicks?: string[]; mealSwaps?: MealSwap[] } = {}
    const localPicks = loadLocal<string>(LOCAL_KEYS.corePicks(client.id))
    const localSwaps = loadLocal<MealSwap>(LOCAL_KEYS.mealSwaps(client.id))
    if (prefs?.corePicks === undefined && localPicks.length) patch.corePicks = localPicks
    if (prefs?.mealSwaps === undefined && localSwaps.length) patch.mealSwaps = localSwaps
    if (!patch.corePicks && !patch.mealSwaps) return
    void setPrefs(client.id, patch).then(() => {
      if (patch.corePicks) localStorage.removeItem(LOCAL_KEYS.corePicks(client.id))
      if (patch.mealSwaps) localStorage.removeItem(LOCAL_KEYS.mealSwaps(client.id))
    })
  }, [client, prefs, setPrefs])

  // Món đã đổi nhận HÀM cập nhật và đọc bản mới nhất lúc ghi: mỗi thẻ thực đơn
  // gọi hook này riêng, nếu ghi đè bằng bản đang giữ trong state thì thẻ này xoá
  // mất món vừa đổi ở thẻ bên cạnh.
  type SwapUpdate = (prev: MealSwap[]) => MealSwap[]
  type PortionUpdate = (prev: MealPortion[]) => MealPortion[]

  if (!clientId) {
    return {
      picks: manualPicks,
      swaps: manualSwaps,
      setPicks: (next: string[]) => {
        setManualPicks(next)
        saveLocal(LOCAL_KEYS.corePicks('manual'), next)
      },
      updateSwaps: (update: SwapUpdate) => {
        const next = update(loadLocal<MealSwap>(LOCAL_KEYS.mealSwaps('manual')))
        setManualSwaps(next)
        saveLocal(LOCAL_KEYS.mealSwaps('manual'), next)
      },
      portions: manualPortions,
      updatePortions: (update: PortionUpdate) => {
        const next = update(loadLocal<MealPortion>(LOCAL_KEYS.mealPortions('manual')))
        setManualPortions(next)
        saveLocal(LOCAL_KEYS.mealPortions('manual'), next)
      },
    }
  }

  return {
    picks: prefs?.corePicks ?? EMPTY_PICKS,
    swaps: prefs?.mealSwaps ?? EMPTY_SWAPS,
    setPicks: (next: string[]) => void setPrefs(clientId, { corePicks: next }),
    updateSwaps: (update: SwapUpdate) => {
      const latest = useClients.getState().getById(clientId)?.nutritionPrefs?.mealSwaps ?? []
      void setPrefs(clientId, { mealSwaps: update(latest) })
    },
    portions: prefs?.mealPortions ?? EMPTY_PORTIONS,
    updatePortions: (update: PortionUpdate) => {
      const latest = useClients.getState().getById(clientId)?.nutritionPrefs?.mealPortions ?? []
      void setPrefs(clientId, { mealPortions: update(latest) })
    },
  }
}
