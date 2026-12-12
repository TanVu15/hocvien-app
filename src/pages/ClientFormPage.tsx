import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useUid } from '../lib/auth'
import { createClient, deleteClient, updateClient, useClient } from '../lib/db'
import { addDays, fmt, parseVN, today } from '../lib/dates'
import { Area, Button, Chip, Field, Label, Screen, Spinner, TopBar, parseNum } from '../components/ui'

const PRESETS = [30, 60, 90, 180]

export default function ClientFormPage() {
  const { id } = useParams()
  const uid = useUid()
  const navigate = useNavigate()
  const editing = Boolean(id)
  const { data: client, loading } = useClient(uid, id ?? '_')

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [social, setSocial] = useState('')
  const [birthYear, setBirthYear] = useState('')
  const [weight, setWeight] = useState('')
  const [goal, setGoal] = useState('')
  const [gender, setGender] = useState<'male' | 'female' | ''>('')
  const [height, setHeight] = useState('')
  const [days, setDays] = useState<number | null>(90)
  const [customDays, setCustomDays] = useState('')
  const [start, setStart] = useState(fmt(today()))
  const [price, setPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!client) return
    setName(client.name)
    setPhone(client.phone)
    setSocial(client.social)
    setBirthYear(client.birthYear)
    setGoal(client.goal)
    setWeight(client.startWeight ? String(client.startWeight).replace('.', ',') : '')
    setGender(client.gender ?? '')
    setHeight(client.heightCm ? String(client.heightCm) : '')
  }, [client])

  const pkgDays = customDays ? parseInt(customDays, 10) || 0 : days ?? 0
  const startISO = parseVN(start)
  const endISO = startISO && pkgDays > 0 ? addDays(startISO, pkgDays) : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return setError('Nhập tên học viên.')
    const info = {
      name: name.trim(),
      phone: phone.trim(),
      social: social.trim(),
      birthYear: birthYear.trim(),
      goal: goal.trim(),
      startWeight: parseNum(weight),
      heightCm: parseNum(height),
      ...(gender ? { gender } : {}),
    }
    setBusy(true)
    setError('')
    try {
      if (editing && id) {
        await updateClient(uid, id, info)
        navigate(`/hoc-vien/${id}`, { replace: true })
      } else {
        if (pkgDays > 0 && !startISO) {
          setBusy(false)
          return setError('Ngày bắt đầu chưa đúng, ví dụ 10/12/2026.')
        }
        const newId = await createClient(uid, info, pkgDays > 0 && startISO ? { days: pkgDays, start: startISO, price: price.trim() } : null)
        navigate(`/hoc-vien/${newId}`, { replace: true })
      }
    } catch (err) {
      setError('Lưu không được: ' + (err as Error).message)
      setBusy(false)
    }
  }

  async function remove() {
    if (!id || !client) return
    if (!confirm(`Xoá học viên ${client.name}? Lịch tập của học viên cũng bị xoá.`)) return
    await deleteClient(uid, id)
    navigate('/', { replace: true })
  }

  if (editing && loading)
    return (
      <Screen>
        <Spinner />
      </Screen>
    )

  return (
    <Screen>
      <TopBar back title={editing ? 'Sửa học viên' : 'Thêm học viên'} />
      <form onSubmit={submit} className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-2">
        <section className="flex flex-col gap-3">
          <Label>Thông tin liên hệ</Label>
          <Field label="Họ và tên" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Nguyễn Minh Anh" required />
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Số điện thoại" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09xx xxx xxx" />
            <Field label="Zalo / Facebook" value={social} onChange={(e) => setSocial(e.target.value)} placeholder="Link hoặc tên" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Năm sinh" inputMode="numeric" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} placeholder="1998" />
            <Field label="Cân nặng ban đầu" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="kg" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] text-soft">Giới tính</span>
              <div className="grid grid-cols-2 gap-2">
                <Chip on={gender === 'male'} onClick={() => setGender(gender === 'male' ? '' : 'male')}>
                  Nam
                </Chip>
                <Chip on={gender === 'female'} onClick={() => setGender(gender === 'female' ? '' : 'female')}>
                  Nữ
                </Chip>
              </div>
            </div>
            <Field label="Chiều cao" inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="cm" />
          </div>
          <Area label="Mục tiêu / ghi chú" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ví dụ: giảm mỡ, đau gối trái nhẹ" />
        </section>

        {!editing && (
          <section className="flex flex-col gap-3">
            <Label>Gói tập</Label>
            <span className="text-[13px] text-soft">Số ngày của gói</span>
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((n) => (
                <Chip
                  key={n}
                  on={!customDays && days === n}
                  onClick={() => {
                    setDays(n)
                    setCustomDays('')
                  }}
                >
                  {n} ngày
                </Chip>
              ))}
            </div>
            <Field label="Hoặc tự nhập số ngày (để 0 nếu chưa mua gói)" inputMode="numeric" value={customDays} onChange={(e) => setCustomDays(e.target.value.replace(/\D/g, ''))} placeholder="Ví dụ: 45" />
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Ngày bắt đầu" value={start} onChange={(e) => setStart(e.target.value)} placeholder="dd/mm/yyyy" />
              <Field label="Học phí" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Ví dụ: 3.000.000" />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-lime-line bg-lime-tint px-3.5 py-3">
              <span className="text-[13px] text-soft">Ngày hết hạn tự tính</span>
              <span className="text-[15px] font-bold text-lime">{endISO ? fmt(endISO) : '—'}</span>
            </div>
          </section>
        )}

        {error && <p className="text-sm text-warn">{error}</p>}
        <div className="flex-1" />
        <Button type="submit" disabled={busy}>
          {busy ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : 'Lưu học viên'}
        </Button>
        {editing && (
          <Button tone="danger" onClick={remove}>
            Xoá học viên
          </Button>
        )}
      </form>
    </Screen>
  )
}

