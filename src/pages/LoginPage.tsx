import { useState, type FormEvent } from 'react'
import { MIN_PASSWORD, authMessage, googleEnabled, inAppBrowser, sendReset, signInEmail, signInGoogle, signUpEmail, useAuth } from '../lib/auth'
import { Button, Field, Screen } from '../components/ui'

type Mode = 'in' | 'up' | 'reset'

const TEXT: Record<Mode, { title: string; submit: string; busy: string }> = {
  in: { title: 'Đăng nhập', submit: 'Đăng nhập', busy: 'Đang đăng nhập…' },
  up: { title: 'Tạo tài khoản', submit: 'Tạo tài khoản', busy: 'Đang tạo…' },
  reset: { title: 'Quên mật khẩu', submit: 'Gửi link đặt lại', busy: 'Đang gửi…' },
}

export default function LoginPage() {
  const { redirectError } = useAuth()
  const [mode, setMode] = useState<Mode>('in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(() => authMessage(redirectError))
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  function go(m: Mode) {
    setMode(m)
    setPassword('')
    setError(null)
    setInfo('')
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    setInfo('')
    try {
      await action()
    } catch (e) {
      setError(authMessage(e))
    } finally {
      setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (mode === 'up' && password.length < MIN_PASSWORD) return setError(`Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`)
    run(async () => {
      if (mode === 'in') await signInEmail(email, password)
      else if (mode === 'up') await signUpEmail(name, email, password)
      else {
        await sendReset(email)
        setInfo('Nếu email này có tài khoản, link đặt lại mật khẩu đã được gửi. Nhớ xem cả mục thư rác.')
      }
    })
  }

  const t = TEXT[mode]
  return (
    <Screen>
      <div className="flex flex-1 flex-col justify-center gap-4 px-6 py-8">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="mb-4 flex flex-col gap-1">
            <img src="/logo.svg" alt="" className="mb-3 size-16 rounded-2xl" />
            <span className="text-sm font-semibold text-lime">Học viên PT</span>
            <h1 className="text-3xl font-extrabold tracking-tight">{t.title}</h1>
            {mode === 'up' && <p className="text-sm text-mute">Dữ liệu học viên của bạn chỉ mình bạn xem được.</p>}
          </div>
          {mode === 'up' && <Field label="Tên của bạn" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {mode !== 'reset' && (
            <Field
              key={mode}
              label={mode === 'up' ? `Mật khẩu (ít nhất ${MIN_PASSWORD} ký tự)` : 'Mật khẩu'}
              type="password"
              autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          )}
          {error && (
            <p role="alert" className="text-sm text-warn">
              {error}
            </p>
          )}
          {info && (
            <p role="status" className="text-sm text-lime">
              {info}
            </p>
          )}
          <Button type="submit" disabled={busy} className="mt-2">
            {busy ? t.busy : t.submit}
          </Button>
        </form>

        {googleEnabled && mode !== 'reset' && (
          <>
            <Button tone="ghost" disabled={busy || inAppBrowser} onClick={() => run(signInGoogle)}>
              Tiếp tục với Google
            </Button>
            {inAppBrowser && (
              <p className="text-center text-[13px] text-mute">
                Google không cho đăng nhập trong Zalo, Facebook… Hãy mở trang này bằng Safari hoặc Chrome, hoặc dùng email.
              </p>
            )}
          </>
        )}

        <div className="flex flex-col items-center">
          {mode === 'in' ? (
            <>
              <LinkBtn onClick={() => go('reset')}>Quên mật khẩu?</LinkBtn>
              <LinkBtn onClick={() => go('up')}>Chưa có tài khoản? Tạo mới</LinkBtn>
            </>
          ) : (
            <LinkBtn onClick={() => go('in')}>Đã có tài khoản? Đăng nhập</LinkBtn>
          )}
        </div>
      </div>
    </Screen>
  )
}

const LinkBtn = ({ onClick, children }: { onClick: () => void; children: string }) => (
  <button type="button" onClick={onClick} className="h-11 px-3 text-sm font-semibold text-lime">
    {children}
  </button>
)
