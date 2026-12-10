#!/usr/bin/env node
/**
 * Chép học viên đang có từ app PTSp sang app Học viên PT.
 *
 * Chỉ ĐỌC dữ liệu PTSp, không sửa gì bên đó. Mặc định chạy thử (in ra
 * danh sách sẽ chép); thêm --ghi mới thật sự ghi vào app mới.
 *
 * Lấy gì:
 *   - Hồ sơ: tên, SĐT, mục tiêu + chấn thương/ghi chú, năm sinh (tính từ tuổi)
 *   - Thời hạn học (startDate → endDate) thành gói tập theo ngày
 *   - Cân nặng trong các lần đánh giá (assessments) thành log cân nặng
 * Không lấy: giáo án, log buổi tập, dinh dưỡng, lịch hẹn cũ.
 *
 * Cách chạy (trong thư mục dự án):
 *   node scripts/import-ptsp.mjs \
 *     --nguon=ptsp-service-account.json \      # key Service Account của project PTSp
 *     --dich=hocvien-service-account.json \    # key của project app mới (bỏ qua nếu dùng chung project)
 *     --pt=<UID tài khoản PT bên PTSp> \
 *     --uid=<UID tài khoản đăng nhập app mới> \
 *     [--tat-ca]                               # lấy cả học viên đã hết hạn (mặc định: chỉ người còn học)
 *     [--ghi]                                  # ghi thật (mặc định: chỉ chạy thử)
 *
 * Chạy lại nhiều lần không bị trùng: mỗi học viên giữ nguyên mã cũ bên PTSp.
 */
import { readFileSync } from 'node:fs'
import { cert, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, '').split('=')
    return [k, v.length ? v.join('=') : true]
  }),
)

function need(key, hint) {
  if (!args[key] || args[key] === true) {
    console.error(`Thiếu --${key}=…  (${hint})`)
    process.exit(1)
  }
  return args[key]
}

const srcKey = need('nguon', 'file key Service Account của project PTSp')
const ptUid = need('pt', 'UID tài khoản PT bên PTSp, xem ở Firebase Console > Authentication')
const newUid = need('uid', 'UID tài khoản đăng nhập app mới')
const dstKey = args.dich && args.dich !== true ? args.dich : srcKey
const write = Boolean(args.ghi)
const all = Boolean(args['tat-ca'])

const load = (f) => JSON.parse(readFileSync(f, 'utf8'))
const src = getFirestore(initializeApp({ credential: cert(load(srcKey)) }, 'nguon'))
const dst = dstKey === srcKey ? src : getFirestore(initializeApp({ credential: cert(load(dstKey)) }, 'dich'))

const pad = (n) => String(n).padStart(2, '0')
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const today = iso(new Date())
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 86_400_000)
const toDate = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null)

const snap = await src.collection('clients').where('ownerId', '==', ptUid).get()
console.log(`PTSp có ${snap.size} học viên của tài khoản này.`)

let copied = 0
for (const doc of snap.docs) {
  const c = doc.data()
  const created = toDate(c.createdAt) ?? new Date()
  const start = c.startDate || iso(created)
  const end = c.endDate || null
  const active = !end || end >= today
  if (!all && !active) {
    console.log(`  bỏ qua  ${c.name} (hết hạn ${end})`)
    continue
  }

  const goalParts = [
    (c.goals ?? []).join(', '),
    c.injuries ? `Chấn thương/lưu ý: ${c.injuries}` : '',
    (c.pinnedWarnings ?? []).length ? `Cảnh báo: ${c.pinnedWarnings.join('; ')}` : '',
  ].filter(Boolean)

  const assessments = await src.collection('clients').doc(doc.id).collection('assessments').get()
  const weights = assessments.docs
    .map((a) => a.data())
    .filter((a) => typeof a.weight === 'number' && a.weight > 0)
    .map((a) => ({ date: iso(toDate(a.date) ?? created), kg: Math.round(a.weight * 10) / 10 }))
    .sort((a, b) => a.date.localeCompare(b.date))

  const pkg = end ? { days: Math.max(1, days(start, end)), start, end, price: '' } : null
  const client = {
    name: c.name ?? 'Chưa có tên',
    phone: c.phone ?? '',
    social: '',
    birthYear: c.age ? String(new Date().getFullYear() - c.age) : '',
    goal: goalParts.join(' · '),
    startWeight: weights[0]?.kg ?? null,
    pkg,
    pause: null,
    createdAt: created.getTime(),
    importedFrom: 'ptsp',
  }

  console.log(
    `  ${write ? 'chép' : 'sẽ chép'}  ${client.name}` +
      (pkg ? ` · gói ${pkg.days} ngày đến ${pkg.end}` : ' · chưa có thời hạn') +
      (weights.length ? ` · ${weights.length} số cân` : ''),
  )
  copied++
  if (!write) continue

  const base = dst.collection('hocvien').doc(newUid).collection('clients').doc(doc.id)
  const batch = dst.batch()
  batch.set(base, client)
  if (pkg) {
    batch.set(base.collection('events').doc('ptsp-start'), {
      type: 'start',
      at: start,
      days: pkg.days,
      endBefore: null,
      endAfter: end,
      note: 'Chuyển từ PTSp',
      createdAt: created.getTime(),
    })
  }
  // Mỗi ngày một số cân (trùng ngày thì lấy lần đo sau)
  for (const w of weights) batch.set(base.collection('weights').doc(w.date), { ...w, createdAt: Date.now() })
  await batch.commit()
}

console.log(
  write
    ? `\nXong: đã chép ${copied} học viên.`
    : `\nChạy thử: ${copied} học viên sẽ được chép. Thêm --ghi để chép thật.`,
)
