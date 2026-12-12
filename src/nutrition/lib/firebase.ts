/**
 * Cầu nối: phần Dinh dưỡng (chép từ PTSp) dùng chung Firebase của app Học viên.
 */
import { auth, db, firebaseConfigured, ROOT } from '../../lib/firebase'

export { auth, db, ROOT }
export const isFirebaseConfigured = firebaseConfigured

export function currentUid(): string {
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Chưa đăng nhập')
  return uid
}
