import { useState, type FormEvent } from 'react'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { Button, Field, Screen } from '../components/ui'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
    } catch {
      setError('Sai email hoặc mật khẩu.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <form onSubmit={submit} className="flex flex-1 flex-col justify-center gap-4 px-6">
        <div className="mb-4 flex flex-col gap-1">
          <span className="text-sm font-semibold text-lime">Học viên PT</span>
          <h1 className="text-3xl font-extrabold tracking-tight">Đăng nhập</h1>
        </div>
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="text-sm text-warn">{error}</p>}
        <Button type="submit" disabled={busy} className="mt-2">
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </form>
    </Screen>
  )
}
