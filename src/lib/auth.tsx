import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth } from './firebase'

interface AuthState {
  user: User | null
  ready: boolean
}

const Ctx = createContext<AuthState>({ user: null, ready: false })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, ready: false })
  useEffect(() => onAuthStateChanged(auth, (user) => setState({ user, ready: true })), [])
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

export function useUid(): string {
  const { user } = useAuth()
  if (!user) throw new Error('Chưa đăng nhập')
  return user.uid
}

export const logout = () => signOut(auth)
