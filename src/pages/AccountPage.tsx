import { useEffect, useState, type FormEvent } from 'react'
import {
  MIN_PASSWORD,
  authMessage,
  changePassword,
  deleteAccount,
  hasPassword,
  logout,
  resendVerification,
  useAuth,
} from '../lib/auth'
import { isPtspAccount } from '../lib/importPtsp'
import { Avatar, Button, Card, Field, Label, Screen, Sheet, TopBar } from '../components/ui'

export default function AccountPage() {
  const user = useAuth().user!
  const [verified, setVerified] = useState(user.emailVerified)
  const [sheet, setSheet] = useState<'password' | 'delete' | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  // Bấm link xác minh ở nơi khác rồi quay lại: hỏi lại máy chủ
  useEffect(() => {
    if (!user.emailVerified) user.reload().then(() => setVerified(user.emailVerified), () => {})
  }, [user])

  async function resend() {
    setBusy(true)
    try {
      await resendVerification()
      setMsg('Đã gửi email xác minh. Nhớ xem cả mục thư rác.')
    } catch (e) {
      setMsg(authMessage(e) ?? '')
    } finally {
      setBusy(false)
    }
  }

  async function out() {
    if (!window.confirm('Đăng xuất khỏi máy này?')) return
    setBusy(true)
    try {
      await logout()
    } catch (e) {
      setMsg(authMessage(e) ?? '')
      setBusy(false)
    }
  }

  return (
    <Screen>
      <TopBar back="/" title="Tài khoản" />
      <div className="flex flex-col gap-3 px-5 pb-8">
        <div className="flex items-center gap-3.5">
          <Avatar name={user.displayName || user.email || '?'} size={56} />
          <div className="flex min-w-0 flex-col">
            {user.displayName && <span className="truncate text-lg font-bold">{user.displayName}</span>}
            <span className="truncate text-sm text-mute">{user.email}</span>
          </div>
        </div>

        {!verified && (
          <Card className="flex flex-col gap-3">
            <Label>Email chưa xác minh</Label>
            <p className="text-sm text-soft">Bấm link trong email để chắc chắn lấy lại được tài khoản khi quên mật khẩu.</p>
            <Button tone="ghost" disabled={busy} onClick={resend} className="h-11 text-sm">
              Gửi lại email xác minh
            </Button>
          </Card>
        )}

        {msg && (
          <p role="status" className="text-sm text-soft">
            {msg}
          </p>
        )}

        {hasPassword(user) && (
          <Button tone="ghost" onClick={() => setSheet('password')}>
            Đổi mật khẩu
          </Button>
        )}
        <Button tone="ghost" disabled={busy} onClick={out}>
          Đăng xuất
        </Button>
        {/* Tài khoản PTSp dùng chung đăng nhập với app cũ: xoá ở đây là mất luôn lối vào PTSp */}
        {!isPtspAccount(user.uid) && (
          <Button tone="danger" className="mt-6" onClick={() => setSheet('delete')}>
            Xoá tài khoản
          </Button>
        )}
      </div>

      <Sheet open={sheet === 'password'} onClose={() => setSheet(null)} title="Đổi mật khẩu">
        <PasswordForm
          onDone={() => {
            setSheet(null)
            setMsg('Đã đổi mật khẩu.')
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)} title="Xoá tài khoản">
        <DeleteForm needPassword={hasPassword(user)} />
      </Sheet>
    </Screen>
  )
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (next.length < MIN_PASSWORD) return setError(`Mật khẩu mới cần ít nhất ${MIN_PASSWORD} ký tự.`)
    setBusy(true)
    setError(null)
    try {
      await changePassword(current, next)
      onDone()
    } catch (err) {
      setError(authMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <Field label="Mật khẩu hiện tại" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      <Field label="Mật khẩu mới" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required />
      {error && <p role="alert" className="text-sm text-warn">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? 'Đang đổi…' : 'Đổi mật khẩu'}</Button>
    </form>
  )
}

function DeleteForm({ needPassword }: { needPassword: boolean }) {
  const [typed, setTyped] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await deleteAccount(password) // xong thì trang tự tải lại về màn đăng nhập
    } catch (err) {
      setError(authMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <p className="text-sm text-soft">Toàn bộ học viên, giáo án, lịch và buổi tập của bạn sẽ bị xoá vĩnh viễn, không khôi phục được.</p>
      {needPassword && (
        <Field label="Mật khẩu" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      )}
      <Field label="Gõ XOÁ để xác nhận" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      {error && <p role="alert" className="text-sm text-warn">{error}</p>}
      <Button type="submit" tone="danger" disabled={busy || !/^(xoá|xóa|xoa)$/i.test(typed.trim().normalize('NFC'))}>
        {busy ? 'Đang xoá…' : 'Xoá vĩnh viễn'}
      </Button>
    </form>
  )
}
