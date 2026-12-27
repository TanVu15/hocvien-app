import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth'
import { clearIndexedDbPersistence, terminate, waitForPendingWrites } from 'firebase/firestore'
import { auth, db } from './firebase'
import { wipeUserData } from './db'

interface AuthState {
  user: User | null
  ready: boolean
  /** Lỗi khi quay về từ trang đăng nhập Google */
  redirectError: unknown
}

const Ctx = createContext<AuthState>({ user: null, ready: false, redirectError: null })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, ready: false, redirectError: null })
  const lastUid = useRef<string | null>(null)

  useEffect(() => {
    let off = () => {}
    let alive = true
    // Chờ xử lý xong kết quả Google rồi mới hiện app, để khỏi chớp qua màn đăng nhập.
    const redirectError = finishRedirect()
    redirectError.then((err) => {
      if (!alive) return
      off = onAuthStateChanged(auth, (user) => {
        // Đăng xuất hoặc đổi người: tải lại trang để không còn dữ liệu người trước trong bộ nhớ.
        if (lastUid.current && lastUid.current !== user?.uid) {
          window.location.replace('/')
          return
        }
        lastUid.current = user?.uid ?? null
        setState({ user, ready: true, redirectError: err })
      })
    })
    return () => {
      alive = false
      off()
    }
  }, [])

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)

export function useUid(): string {
  const { user } = useAuth()
  if (!user) throw new Error('Chưa đăng nhập')
  return user.uid
}

/* ---------- Email + mật khẩu ---------- */

export const MIN_PASSWORD = 8

export const signInEmail = (email: string, password: string) => signInWithEmailAndPassword(auth, email.trim(), password)

export async function signUpEmail(name: string, email: string, password: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password)
  // Tài khoản đã tạo xong: tên hay email xác minh có lỗi thì vẫn cho vào, gửi lại được ở trang Tài khoản.
  await Promise.allSettled([name.trim() ? updateProfile(user, { displayName: name.trim() }) : null, sendEmailVerification(user)])
}

export async function sendReset(email: string) {
  try {
    await sendPasswordResetEmail(auth, email.trim())
  } catch (e) {
    // Không tiết lộ email nào đã có tài khoản
    if (codeOf(e) !== 'auth/user-not-found') throw e
  }
}

export const resendVerification = () => sendEmailVerification(auth.currentUser!)

export async function changePassword(current: string, next: string) {
  await reauthPassword(current)
  await updatePassword(auth.currentUser!, next)
}

const reauthPassword = (password: string) => {
  const u = auth.currentUser!
  return reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, password))
}

export const hasPassword = (u: User) => u.providerData.some((p) => p.providerId === 'password')

/* ---------- Google ---------- */

/** Chỉ bật khi Firebase đã cấu hình xong Google, tránh hiện nút bấm vào là lỗi. */
export const googleEnabled = import.meta.env.VITE_GOOGLE_LOGIN === '1'

const ua = navigator.userAgent
/** Trình duyệt nhúng trong Zalo, Facebook…: Google từ chối đăng nhập ở đây. */
export const inAppBrowser = /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|TikTok|musical_ly/i.test(ua)

// Popup trên điện thoại hay kẹt màn trắng nên dùng chuyển trang (bài học từ MyWallet).
const useRedirect =
  window.matchMedia('(display-mode: standalone)').matches ||
  /iPhone|iPad|iPod|Android/i.test(ua) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua)) // iPad tự báo là Mac

function googleProvider() {
  const p = new GoogleAuthProvider()
  p.setCustomParameters({ prompt: 'select_account' }) // luôn cho chọn, không tự vào tài khoản lần trước
  return p
}

export async function signInGoogle() {
  if (useRedirect) return signInWithRedirect(auth, googleProvider())
  try {
    await signInWithPopup(auth, googleProvider())
  } catch (e) {
    if (codeOf(e) !== 'auth/popup-blocked') throw e
    await signInWithRedirect(auth, googleProvider())
  }
}

async function finishRedirect(): Promise<unknown> {
  if (!googleEnabled) return null
  try {
    await getRedirectResult(auth)
    return null
  } catch (e) {
    return e
  }
}

/* ---------- Đăng xuất, xoá tài khoản ---------- */

/**
 * Đăng xuất. Đã đồng bộ hết thì xoá luôn bản lưu offline trên máy (máy dùng chung).
 * Còn dữ liệu chưa gửi được (mất mạng) thì giữ lại, đăng nhập lại sẽ gửi tiếp.
 */
export async function logout() {
  const synced = await Promise.race([
    waitForPendingWrites(db).then(() => true),
    new Promise<boolean>((r) => setTimeout(() => r(false), 3000)),
  ]).catch(() => false)
  if (synced) await clearCache()
  await signOut(auth) // AuthProvider tự tải lại trang
}

async function clearCache() {
  try {
    await terminate(db)
    await clearIndexedDbPersistence(db)
  } catch {
    // App đang mở ở tab khác thì không xoá được; bỏ qua
  }
}

const RECENT_MS = 4 * 60 * 1000

/**
 * Xoá tài khoản: xác nhận lại danh tính → xoá dữ liệu → xoá tài khoản.
 * Phải theo thứ tự này: Firebase chỉ cho xoá khi vừa đăng nhập, và xoá tài khoản trước
 * thì rules không còn cho xoá dữ liệu nữa.
 */
export async function deleteAccount(password: string) {
  const u = auth.currentUser!
  if (!navigator.onLine) throw new Error('Cần có mạng để xoá tài khoản.')
  if (hasPassword(u)) await reauthPassword(password)
  else if (Date.now() - Date.parse(u.metadata.lastSignInTime ?? '') > RECENT_MS) {
    if (useRedirect) throw new Error('Để xác nhận, hãy đăng xuất, đăng nhập lại bằng Google rồi xoá ngay sau đó.')
    await reauthenticateWithPopup(u, googleProvider())
  }
  await wipeUserData(u.uid)
  await waitForPendingWrites(db)
  await deleteUser(u)
}

/* ---------- Lỗi ---------- */

const codeOf = (e: unknown) => (e as { code?: string } | null)?.code ?? ''

/** Đổi lỗi Firebase thành câu dễ hiểu; null khi người dùng tự đóng cửa sổ. */
export function authMessage(e: unknown): string | null {
  if (!e) return null
  if (e instanceof Error && !codeOf(e)) return e.message
  switch (codeOf(e)) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Sai email hoặc mật khẩu.'
    case 'auth/invalid-email':
      return 'Email chưa đúng.'
    case 'auth/email-already-in-use':
      return 'Email này đã có tài khoản. Hãy đăng nhập, hoặc bấm Quên mật khẩu.'
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Mật khẩu quá yếu, hãy đặt dài hơn.'
    case 'auth/user-disabled':
      return 'Tài khoản này đã bị khoá.'
    case 'auth/too-many-requests':
      return 'Thử quá nhiều lần. Đợi vài phút rồi thử lại.'
    case 'auth/network-request-failed':
      return 'Mất kết nối, kiểm tra mạng rồi thử lại.'
    case 'auth/user-mismatch':
      return 'Hãy chọn đúng tài khoản Google đang đăng nhập.'
    case 'auth/requires-recent-login':
      return 'Hãy đăng xuất, đăng nhập lại rồi thử lần nữa.'
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'Cách đăng nhập này chưa được bật.'
    case 'auth/unauthorized-domain':
      return 'Tên miền này chưa được phép đăng nhập (Firebase → Authentication → Authorized domains).'
    default:
      return `Không thực hiện được: ${e instanceof Error ? e.message : String(e)}`
  }
}
