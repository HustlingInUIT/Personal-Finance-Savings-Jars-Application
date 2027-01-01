import { useState } from 'react'
import { BarChart3, PiggyBank, ShieldCheck, Wallet } from 'lucide-react'
import { localDateKey } from './dateUtils'

const API_URL = 'http://localhost:8080/api/auth'

async function authRequest(path, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Có lỗi xảy ra. Vui lòng thử lại.')
  return data
}

const highlights = [
  {
    Icon: BarChart3,
    title: 'Phân tích chi tiêu trực quan',
    desc: 'Biểu đồ Donut, so sánh kỳ trước và xu hướng 6 tháng rõ ràng.'
  },
  {
    Icon: PiggyBank,
    title: 'Hũ tiết kiệm tự động trích',
    desc: 'Tự phân bổ % thu nhập vào từng mục tiêu ngay khi ghi nhận.'
  },
  {
    Icon: ShieldCheck,
    title: 'Kiểm soát ngân sách tức thời',
    desc: 'Cảnh báo sớm khi hạn mức ngày hoặc tháng sắp chạm ngưỡng.'
  }
]

export default function AuthPage({ onAuthenticated, initialError = '' }) {
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const [success, setSuccess] = useState('')
  const [login, setLogin] = useState({ username: '', password: '' })
  const [register, setRegister] = useState({
    username: '', password: '', confirmPassword: '', fullName: '', birthDate: '',
    email: '', phone: '', pincode: '', confirmPincode: ''
  })
  const [reset, setReset] = useState({ username: '', pincode: '', newPassword: '', confirmPassword: '' })

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setSuccess('')
  }

  const submitLogin = async (event) => {
    event.preventDefault()
    const username = login.username.trim()
    if (!username) return setError('Vui lòng nhập tên đăng nhập.')
    setBusy(true); setError(''); setSuccess('')
    try {
      const result = await authRequest('/login', { ...login, username })
      onAuthenticated(result)
    } catch (ex) {
      setError(ex.message)
    } finally {
      setBusy(false)
    }
  }

  const submitRegister = async (event) => {
    event.preventDefault()
    setError(''); setSuccess('')
    const username = register.username.trim()
    const fullName = register.fullName.trim()
    if (!/^[a-zA-Z0-9._-]{3,50}$/.test(username)) {
      return setError('Tên đăng nhập gồm 3–50 ký tự chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới.')
    }
    if (!fullName) return setError('Vui lòng nhập họ tên.')
    if (register.password.length < 6) return setError('Mật khẩu cần ít nhất 6 ký tự.')
    if (register.password !== register.confirmPassword) return setError('Mật khẩu nhập lại không khớp.')
    if (!/^\d{4,6}$/.test(register.pincode)) return setError('Mã PIN phải gồm 4–6 chữ số.')
    if (register.pincode !== register.confirmPincode) return setError('Mã PIN nhập lại không khớp.')
    setBusy(true)
    try {
      await authRequest('/register', {
        username,
        password: register.password,
        fullName,
        birthDate: register.birthDate,
        email: register.email.trim(),
        phone: register.phone.trim(),
        pincode: register.pincode
      })
      setSuccess('Đăng ký thành công. Bạn có thể đăng nhập ngay.')
      setLogin({ username, password: '' })
      setMode('login')
    } catch (ex) {
      setError(ex.message)
    } finally {
      setBusy(false)
    }
  }

  const submitReset = async (event) => {
    event.preventDefault()
    setError(''); setSuccess('')
    const username = reset.username.trim()
    if (!username) return setError('Vui lòng nhập tên đăng nhập.')
    if (!/^\d{4,6}$/.test(reset.pincode)) return setError('Mã PIN phải gồm 4–6 chữ số.')
    if (reset.newPassword.length < 6) return setError('Mật khẩu mới cần ít nhất 6 ký tự.')
    if (reset.newPassword !== reset.confirmPassword) return setError('Mật khẩu nhập lại không khớp.')
    setBusy(true)
    try {
      await authRequest('/forgot-password', {
        username,
        pincode: reset.pincode,
        newPassword: reset.newPassword
      })
      setSuccess('Đã đổi mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.')
      setLogin({ username, password: '' })
      setReset({ username: '', pincode: '', newPassword: '', confirmPassword: '' })
      setMode('login')
    } catch (ex) {
      setError(ex.message)
    } finally {
      setBusy(false)
    }
  }

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-sage focus:ring-2 focus:ring-sage/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100'
  const labelClass = 'block text-xs sm:text-sm font-semibold text-gray-600 dark:text-gray-300'

  return (
    <div className="min-h-screen bg-mist dark:bg-gray-950 text-ink dark:text-gray-100 flex items-center justify-center p-4 sm:p-6">
      <div className="card-3d w-full max-w-5xl grid lg:grid-cols-[1.05fr_1fr] overflow-hidden rounded-3xl border border-gray-200/70 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-2xl animate-modalPop">
        {/* Cột trái: Panel thương hiệu & điểm nổi bật (Desktop) */}
        <section className="hidden lg:flex flex-col justify-between p-10 text-white relative overflow-hidden bg-sage">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-black/15 blur-2xl"
          />

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="icon-tile-3d flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
                <Wallet className="h-6 w-6 text-white" strokeWidth={2.2} />
              </span>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight leading-none">FinTrack</h1>
                <p className="text-xs text-white/80 mt-1">Quản lý tài chính cá nhân</p>
              </div>
            </div>

            {/* Thẻ kính 3D lơ lửng trang trí */}
            <div
              aria-hidden="true"
              className="animate-float3d rounded-2xl border border-white/30 bg-white/15 px-3.5 py-2 backdrop-blur-md shadow-xl text-right"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">Hũ mục tiêu</div>
              <div className="text-sm font-extrabold text-white tabular-nums">+85% hoàn thành</div>
            </div>
          </div>

          <div className="relative space-y-6 my-10">
            <div>
              <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
                Làm chủ từng khoản thu chi, chạm nhanh mục tiêu tiết kiệm.
              </h2>
              <p className="mt-3 text-sm text-white/85 leading-relaxed">
                Ghi chép gọn gàng, phân tích thông minh và tự động chia tiền vào các hũ mục tiêu của bạn mỗi ngày.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              {highlights.map(({ Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-3.5">
                  <span className="icon-tile-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                    <Icon className="h-4.5 w-4.5 text-white" strokeWidth={2.1} />
                  </span>
                  <div>
                    <div className="text-sm font-bold leading-snug">{title}</div>
                    <div className="text-xs text-white/80 mt-0.5 leading-relaxed">{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="relative text-xs text-white/70">
            © {new Date().getFullYear()} FinTrack · Personal Finance &amp; Savings Jars
          </p>
        </section>

        {/* Cột phải: Form Đăng nhập / Đăng ký / Quên mật khẩu */}
        <section className="p-6 sm:p-9 lg:p-10 flex flex-col justify-center">
          {/* Logo hiển thị riêng trên Mobile / Tablet */}
          <div className="lg:hidden mb-6 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-white shadow-md">
              <Wallet className="h-6 w-6" strokeWidth={2.2} />
            </span>
            <h1 className="mt-2.5 text-2xl font-extrabold text-ink">FinTrack</h1>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">Quản lý tài chính cá nhân</p>
          </div>

          <div className="mb-5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-ink">
              {mode === 'login' ? 'Chào mừng trở lại' : mode === 'register' ? 'Tạo tài khoản mới' : 'Khôi phục mật khẩu'}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-gray-500 dark:text-gray-400">
              {mode === 'login'
                ? 'Đăng nhập để tiếp tục theo dõi tài chính của bạn.'
                : mode === 'register'
                  ? 'Chỉ mất chưa đầy 1 phút để bắt đầu.'
                  : 'Nhập tên đăng nhập và mã PIN khôi phục đã đăng ký.'}
            </p>
          </div>

          {mode !== 'reset' && (
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-mist p-1 dark:bg-gray-800">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-lg py-2 text-sm font-bold transition-all cursor-pointer ${
                  mode === 'login' ? 'bg-white text-ink shadow-sm dark:bg-gray-900' : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-lg py-2 text-sm font-bold transition-all cursor-pointer ${
                  mode === 'register' ? 'bg-white text-ink shadow-sm dark:bg-gray-900' : 'text-gray-500 dark:text-gray-400'
                }`}
              >
                Đăng ký
              </button>
            </div>
          )}

          {error && <p role="alert" className="mb-4 rounded-xl bg-alert/10 px-3 py-2.5 text-xs sm:text-sm font-semibold text-alert">{error}</p>}
          {success && <p role="status" className="mb-4 rounded-xl bg-sage/10 px-3 py-2.5 text-xs sm:text-sm font-semibold text-sage">{success}</p>}

          {mode === 'login' && (
            <form onSubmit={submitLogin} className="space-y-4">
              <label className={labelClass}>Tên đăng nhập
                <input className={inputClass} value={login.username} onChange={(e) => setLogin({ ...login, username: e.target.value })} autoComplete="username" required />
              </label>
              <label className={labelClass}>Mật khẩu
                <input type="password" className={inputClass} value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} autoComplete="current-password" required />
              </label>
              <button disabled={busy} className="w-full rounded-xl bg-sage py-3 font-bold text-white shadow-md transition hover:bg-sage/90 disabled:opacity-60 cursor-pointer">
                {busy ? 'Đang đăng nhập...' : 'Đăng nhập'}
              </button>
              <button type="button" onClick={() => switchMode('reset')} className="w-full text-xs sm:text-sm font-semibold text-sage hover:underline cursor-pointer">
                Quên mật khẩu?
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={submitRegister} className="space-y-3 max-h-[58vh] overflow-y-auto pr-1">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>Tên đăng nhập <span className="text-alert">*</span>
                  <input className={inputClass} value={register.username} onChange={(e) => setRegister({ ...register, username: e.target.value })} autoComplete="username" minLength={3} maxLength={50} pattern="[a-zA-Z0-9._\-]{3,50}" title="3–50 ký tự chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới" required />
                </label>
                <label className={labelClass}>Họ tên <span className="text-alert">*</span>
                  <input className={inputClass} value={register.fullName} onChange={(e) => setRegister({ ...register, fullName: e.target.value })} maxLength={100} required />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>Mật khẩu <span className="text-alert">*</span>
                  <input type="password" className={inputClass} value={register.password} onChange={(e) => setRegister({ ...register, password: e.target.value })} autoComplete="new-password" minLength={6} maxLength={128} required />
                </label>
                <label className={labelClass}>Nhập lại mật khẩu <span className="text-alert">*</span>
                  <input type="password" className={inputClass} value={register.confirmPassword} onChange={(e) => setRegister({ ...register, confirmPassword: e.target.value })} autoComplete="new-password" maxLength={128} required />
                </label>
              </div>
              <label className={labelClass}>Ngày sinh <span className="text-alert">*</span>
                <input type="date" className={inputClass} min="1900-01-01" max={localDateKey()} value={register.birthDate} onChange={(e) => setRegister({ ...register, birthDate: e.target.value })} required />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>Email (tùy chọn)
                  <input type="email" className={inputClass} value={register.email} onChange={(e) => setRegister({ ...register, email: e.target.value })} autoComplete="email" maxLength={150} />
                </label>
                <label className={labelClass}>Số điện thoại (tùy chọn)
                  <input type="tel" className={inputClass} value={register.phone} onChange={(e) => setRegister({ ...register, phone: e.target.value })} autoComplete="tel" maxLength={20} />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>Mã PIN khôi phục <span className="text-alert">*</span>
                  <input type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength="6" className={inputClass} value={register.pincode} onChange={(e) => setRegister({ ...register, pincode: e.target.value.replace(/\D/g, '') })} placeholder="4–6 chữ số" required />
                </label>
                <label className={labelClass}>Nhập lại mã PIN <span className="text-alert">*</span>
                  <input type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength="6" className={inputClass} value={register.confirmPincode} onChange={(e) => setRegister({ ...register, confirmPincode: e.target.value.replace(/\D/g, '') })} required />
                </label>
              </div>
              <button disabled={busy} className="w-full rounded-xl bg-sage py-3 font-bold text-white shadow-md transition hover:bg-sage/90 disabled:opacity-60 cursor-pointer">
                {busy ? 'Đang đăng ký...' : 'Tạo tài khoản'}
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={submitReset} className="space-y-4">
              <label className={labelClass}>Tên đăng nhập
                <input className={inputClass} value={reset.username} onChange={(e) => setReset({ ...reset, username: e.target.value })} required />
              </label>
              <label className={labelClass}>Mã PIN khôi phục
                <input type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength="6" className={inputClass} value={reset.pincode} onChange={(e) => setReset({ ...reset, pincode: e.target.value.replace(/\D/g, '') })} required />
              </label>
              <label className={labelClass}>Mật khẩu mới
                <input type="password" className={inputClass} value={reset.newPassword} onChange={(e) => setReset({ ...reset, newPassword: e.target.value })} minLength="6" autoComplete="new-password" required />
              </label>
              <label className={labelClass}>Nhập lại mật khẩu mới
                <input type="password" className={inputClass} value={reset.confirmPassword} onChange={(e) => setReset({ ...reset, confirmPassword: e.target.value })} autoComplete="new-password" required />
              </label>
              <button disabled={busy} className="w-full rounded-xl bg-sage py-3 font-bold text-white shadow-md transition hover:bg-sage/90 disabled:opacity-60 cursor-pointer">
                {busy ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}
              </button>
              <button type="button" onClick={() => switchMode('login')} className="w-full text-xs sm:text-sm font-semibold text-gray-500 hover:underline cursor-pointer">
                Quay lại đăng nhập
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
