// Kiểm tra firestore.rules bằng emulator: npm run test:rules (cần Java)
import assert from 'node:assert/strict'
import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithCustomToken } from 'firebase/auth'
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, query, setDoc, setLogLevel, where } from 'firebase/firestore'

setLogLevel('silent')
const apps = []
function connect(name) {
  const app = initializeApp({ apiKey: 'demo', projectId: 'demo-hocvien' }, name)
  apps.push(app)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  return { auth, db }
}
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
// Emulator nhận custom token không ký, nhờ vậy giả được UID của PT gốc
const tokenFor = (uid) => {
  const iat = Math.floor(Date.now() / 1000)
  const sa = 'test@demo-hocvien.iam.gserviceaccount.com'
  const aud = 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit'
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ iss: sa, sub: sa, aud, iat, exp: iat + 3600, uid })}.`
}

const PT = 'BCLosipp0EWQr37l72y4hjVuhp22'
const pt = connect('pt')
await signInWithCustomToken(pt.auth, tokenFor(PT))
const la = connect('nguoi-la')
const LA = (await createUserWithEmailAndPassword(la.auth, `la${Date.now()}@test.vn`, 'matkhau123')).user.uid
const khach = connect('chua-dang-nhap')

const deny = (label, p) =>
  assert.rejects(p, (e) => e.code === 'permission-denied', `PHẢI bị chặn: ${label}`).then(() => console.log('✓ chặn  ', label))
const allow = async (label, p) => {
  await p.catch((e) => assert.fail(`PHẢI được phép: ${label} (${e.code})`))
  console.log('✓ cho   ', label)
}

const mine = `hocvien/${PT}/clients/hv1`
await allow('PT gốc ghi học viên của mình', setDoc(doc(pt.db, mine), { name: 'A' }))
await allow('PT gốc ghi cân nặng', setDoc(doc(pt.db, `${mine}/weights/2026-01-01`), { kg: 60 }))
await allow('PT gốc ghi học viên PTSp', setDoc(doc(pt.db, 'clients/cu1'), { ownerId: PT, name: 'B' }))
await allow('PT gốc đọc học viên PTSp', getDocs(query(collection(pt.db, 'clients'), where('ownerId', '==', PT))))

const his = `hocvien/${LA}/clients/hv1`
await allow('Tài khoản mới ghi học viên của mình', setDoc(doc(la.db, his), { name: 'C' }))
await allow('Tài khoản mới xoá học viên của mình', deleteDoc(doc(la.db, his)))
for (const [who, db] of [['Tài khoản mới', la.db], ['Chưa đăng nhập', khach.db]]) {
  await deny(`${who} xem danh sách học viên của PT gốc`, getDocs(collection(db, `hocvien/${PT}/clients`)))
  await deny(`${who} đọc một học viên của PT gốc`, getDoc(doc(db, mine)))
  await deny(`${who} đọc cân nặng học viên của PT gốc`, getDocs(collection(db, `${mine}/weights`)))
  await deny(`${who} sửa học viên của PT gốc`, setDoc(doc(db, mine), { name: 'X' }))
  await deny(`${who} đọc học viên PTSp`, getDoc(doc(db, 'clients/cu1')))
  await deny(`${who} chép học viên PTSp`, getDocs(query(collection(db, 'clients'), where('ownerId', '==', LA))))
  await deny(`${who} tạo học viên trong PTSp`, setDoc(doc(db, 'clients/moi'), { ownerId: LA }))
  await deny(`${who} đọc bài tập PTSp`, getDocs(collection(db, 'exercises')))
}
await deny('PT gốc xem dữ liệu tài khoản mới', getDocs(collection(pt.db, `hocvien/${LA}/clients`)))

console.log('Rules đạt hết.')
await Promise.all(apps.map(deleteApp))
process.exit(0)
