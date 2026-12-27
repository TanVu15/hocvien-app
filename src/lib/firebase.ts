import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

// Đăng nhập Google trên iPhone chuyển sang trang Google rồi quay về. Safari chặn cookie khác
// tên miền nên authDomain phải trùng tên miền đang mở app (bài học từ MyWallet).
const host = window.location.hostname
const authDomain = /\.(web\.app|firebaseapp\.com)$/.test(host) ? host : import.meta.env.VITE_FIREBASE_AUTH_DOMAIN

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const firebaseConfigured = Boolean(config.apiKey && config.projectId)

const app = initializeApp(firebaseConfigured ? config : { apiKey: 'missing', projectId: 'missing', appId: 'missing' })

export const auth = getAuth(app)
auth.languageCode = 'vi' // email xác minh, đặt lại mật khẩu

// Cache offline: phòng gym sóng yếu vẫn xem và ghi được, có mạng lại tự đồng bộ.
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

// Chạy thử với Firebase Emulator, không đụng dữ liệu thật: npm run dev:emu
if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATOR === '1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

/** Mọi dữ liệu của app nằm dưới hocvien/{uid}/… để không đụng dữ liệu app khác cùng project. */
export const ROOT = 'hocvien'
