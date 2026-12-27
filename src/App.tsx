import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { firebaseConfigured } from './lib/firebase'
import { Screen, Spinner } from './components/ui'
import AccountPage from './pages/AccountPage'
import LoginPage from './pages/LoginPage'
import ClientsPage from './pages/ClientsPage'
import ClientFormPage from './pages/ClientFormPage'
import ProfilePage from './pages/ProfilePage'
import PackagePage from './pages/PackagePage'
import SchedulePage from './pages/SchedulePage'
import WorkoutPage from './pages/WorkoutPage'
import TodayPage from './pages/TodayPage'
import WeightPage from './pages/WeightPage'
import HistoryPage from './pages/HistoryPage'
import PlansPage from './pages/PlansPage'

const NutritionRoute = lazy(() => import('./pages/NutritionRoute'))

export default function App() {
  const { user, ready } = useAuth()

  if (!firebaseConfigured) {
    return (
      <Screen>
        <div className="flex flex-1 flex-col justify-center gap-3 px-6 text-center">
          <h1 className="text-2xl font-extrabold">Chưa cấu hình Firebase</h1>
          <p className="text-sm text-mute">
            Sao chép <code className="text-lime">.env.example</code> thành <code className="text-lime">.env.local</code>, điền thông tin
            Firebase rồi chạy lại <code className="text-lime">npm run dev</code>.
          </p>
        </div>
      </Screen>
    )
  }

  if (!ready)
    return (
      <Screen>
        <Spinner />
      </Screen>
    )

  if (!user)
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    )

  return (
    <Routes>
      <Route path="/" element={<ClientsPage />} />
      <Route path="/hoc-vien/moi" element={<ClientFormPage />} />
      <Route path="/hoc-vien/:id" element={<ProfilePage />} />
      <Route path="/hoc-vien/:id/sua" element={<ClientFormPage />} />
      <Route path="/hoc-vien/:id/goi-tap" element={<PackagePage />} />
      <Route path="/hoc-vien/:id/can-nang" element={<WeightPage />} />
      <Route path="/hoc-vien/:id/lich-su" element={<HistoryPage />} />
      <Route path="/hoc-vien/:id/tap" element={<WorkoutPage />} />
      <Route path="/tai-khoan" element={<AccountPage />} />
      <Route path="/lich" element={<SchedulePage />} />
      <Route path="/giao-an" element={<PlansPage />} />
      <Route path="/giao-an/:planId" element={<PlansPage />} />
      <Route path="/buoi-tap" element={<TodayPage />} />
      <Route
        path="/hoc-vien/:id/dinh-duong"
        element={
          <Suspense
            fallback={
              <Screen>
                <Spinner />
              </Screen>
            }
          >
            <NutritionRoute />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
