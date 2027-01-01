import { useRef, useState } from 'react'
import { BarChart3, CheckCircle2, PiggyBank, ShieldCheck, Sparkles, TrendingUp, Wallet } from 'lucide-react'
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
    title: 'Phân tích trực quan',
    desc: 'Donut, xu hướng 6 tháng & báo cáo năm'
  },
  {
    Icon: PiggyBank,
    title: 'Hũ tự động trích %',
    desc: 'Tự chia thu nhập vào từng mục tiêu'
  },
  {
    Icon: ShieldCheck,
    title: 'Cảnh báo ngân sách',
    desc: 'Kiểm soát hạn mức ngày & tháng tức thời'
  }
]

function AuthHero3DShowcase({ stageRef }) {
  return (
    <div className="relative my-4 flex items-center justify-center py-4 select-none" style={{ perspective: '1100px' }}>
      <div
        ref={stageRef}
        className="auth-stage-3d relative w-full max-w-[330px] h-[250px] flex items-center justify-center"
      >
        {/* Lớp nền sâu (translateZ 14px): Đĩa kính phát sáng dưới đáy */}
        <div
          aria-hidden="true"
          className="auth-depth-back absolute inset-x-7 inset-y-4 rounded-[2rem] border border-white/20 bg-white/10 backdrop-blur-md shadow-[0_24px_48px_rgba(0,0,0,0.22),inset_0_1px_0_rgba(255,255,255,0.35)]"
        />

        {/* Đồng xu 3D lơ lửng góc trên trái (translateZ 78px) */}
        <div
          aria-hidden="true"
          className="auth-depth-top absolute -top-1 left-6 z-20"
        >
          <div className="animate-float3d flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-200/90 bg-gradient-to-br from-amber-300 via-amber-400 to-amber-600 text-amber-950 font-black text-base shadow-[0_12px_22px_rgba(0,0,0,0.28),inset_0_2px_2px_rgba(255,255,255,0.75)]">
            ₫
          </div>
        </div>

        {/* Đồng xu 3D nhỏ góc dưới phải (translateZ 78px) */}
        <div
          aria-hidden="true"
          className="auth-depth-top absolute bottom-3 right-5 z-20"
        >
          <div className="animate-float3dSlow flex h-9 w-9 items-center justify-center rounded-full border border-amber-100/80 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-amber-950 font-extrabold text-xs shadow-[0_10px_18px_rgba(0,0,0,0.26),inset_0_1.5px_2px_rgba(255,255,255,0.75)]">
            ★
          </div>
        </div>

        {/* Lớp giữa (translateZ 38px): Bình thủy tinh tiết kiệm 3D trung tâm */}
        <div aria-hidden="true" className="auth-depth-mid relative z-10 w-36 h-44 flex items-center justify-center">
          <svg viewBox="0 0 120 150" className="w-full h-full overflow-visible drop-shadow-[0_18px_24px_rgba(0,0,0,0.3)]">
            <defs>
              <clipPath id="auth-hero-jar-clip">
                <path d="M30 36 C21 39, 18 49, 18 62 L18 114 C18 128, 27 136, 42 136 L78 136 C93 136, 102 128, 102 114 L102 62 C102 49, 99 39, 90 36 Z" />
              </clipPath>
              <linearGradient id="auth-hero-lid" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#b45309" />
                <stop offset="32%" stopColor="#fcd34d" />
                <stop offset="68%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              <linearGradient id="auth-hero-glass" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.46" />
                <stop offset="45%" stopColor="#ffffff" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0.26" />
              </linearGradient>
              <linearGradient id="auth-hero-liquid" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fde68a" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.88" />
              </linearGradient>
            </defs>

            {/* Bóng đáy bình */}
            <ellipse cx="60" cy="143" rx="36" ry="6" fill="rgba(0, 0, 0, 0.25)" />

            {/* Thành bình thủy tinh */}
            <path
              d="M30 36 C21 39, 18 49, 18 62 L18 114 C18 128, 27 136, 42 136 L78 136 C93 136, 102 128, 102 114 L102 62 C102 49, 99 39, 90 36 Z"
              fill="url(#auth-hero-glass)"
            />

            {/* Mực tích lũy vàng ánh kim + đồng xu bên trong */}
            <g clipPath="url(#auth-hero-jar-clip)">
              <g style={{ transform: 'translateY(64px)' }}>
                <g className="animate-jarWave" style={{ opacity: 0.55 }}>
                  <path
                    d="M -30 0 Q -10 -6, 10 0 T 50 0 T 90 0 T 130 0 T 170 0 L 170 90 L -30 90 Z"
                    fill="#fef3c7"
                  />
                </g>
                <path
                  d="M -15 3 Q 10 -4, 35 3 T 85 3 T 135 3 L 135 90 L -15 90 Z"
                  fill="url(#auth-hero-liquid)"
                />
                <ellipse cx="60" cy="3.5" rx="39" ry="4.5" fill="#ffffff" fillOpacity="0.38" />
              </g>

              {/* Chồng xu vàng dưới đáy hũ */}
              <g opacity="0.96">
                <ellipse cx="44" cy="127" rx="12" ry="5" fill="#d97706" stroke="#fef3c7" strokeWidth="1" />
                <ellipse cx="74" cy="128" rx="12" ry="4.8" fill="#b45309" stroke="#fde68a" strokeWidth="1" />
                <ellipse cx="59" cy="122" rx="12.5" ry="5" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1" />
                <ellipse cx="48" cy="116" rx="11.5" ry="4.6" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1" />
                <ellipse cx="70" cy="117" rx="11.5" ry="4.6" fill="#f59e0b" stroke="#fef3c7" strokeWidth="1" />
              </g>
            </g>

            {/* Vệt sáng phản chiếu mặt kính cong */}
            <path
              d="M28 48 C25 58, 25 104, 28 119"
              fill="none"
              stroke="#ffffff"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeOpacity="0.72"
            />
            <path
              d="M35 53 L35 76"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeOpacity="0.45"
            />
            <path
              d="M92 50 C94 60, 94 103, 91 119"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeOpacity="0.35"
            />

            {/* Viền bình thủy tinh */}
            <path
              d="M30 36 C21 39, 18 49, 18 62 L18 114 C18 128, 27 136, 42 136 L78 136 C93 136, 102 128, 102 114 L102 62 C102 49, 99 39, 90 36 Z"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.55"
              strokeWidth="2"
            />

            {/* Cổ bình */}
            <rect
              x="28"
              y="26"
              width="64"
              height="9.5"
              rx="4.5"
              fill="#ffffff"
              fillOpacity="0.42"
              stroke="#ffffff"
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />

            {/* Nắp vàng 3D */}
            <rect x="31" y="13" width="58" height="14" rx="6" fill="url(#auth-hero-lid)" />
            <path d="M38 17 H76" stroke="#fffbeb" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.75" />
          </svg>
        </div>

        {/* Lớp nổi phía trước 1 (translateZ 62px): Thẻ kính Tự trích thu nhập */}
        <div
          aria-hidden="true"
          className="auth-depth-front absolute top-3 -right-2 sm:right-0 z-20 rounded-2xl border border-white/35 bg-white/18 px-3.5 py-2.5 backdrop-blur-xl shadow-[0_16px_32px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.55)]"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/25 text-white shadow-inner">
              <TrendingUp className="h-3.5 w-3.5" strokeWidth={2.4} />
            </span>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-white/80">Tự trích vào hũ</div>
              <div className="text-xs font-extrabold text-white tabular-nums">+2.500.000 đ</div>
            </div>
          </div>
        </div>

        {/* Lớp nổi phía trước 2 (translateZ 62px): Thẻ kính Ngân sách ổn định */}
        <div
          aria-hidden="true"
          className="auth-depth-front absolute bottom-2 -left-2 sm:left-0 z-20 w-44 rounded-2xl border border-white/35 bg-white/18 px-3.5 py-2.5 backdrop-blur-xl shadow-[0_16px_32px_rgba(0,0,0,0.24),inset_0_1px_0_rgba(255,255,255,0.55)]"
        >
          <div className="flex items-center justify-between text-[10px] font-bold text-white/90">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-amber-200" strokeWidth={2.5} /> Ngân sách
            </span>
            <span className="tabular-nums">62%</span>
          </div>
          <div className="mt-1.5 h-2 w-full rounded-full bg-black/20 p-0.5 shadow-inner">
            <div className="h-full w-[62%] rounded-full bg-gradient-to-r from-white/95 to-amber-200 shadow-sm" />
          </div>
        </div>
      </div>
    </div>
  )
}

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

  const leftPanelRef = useRef(null)
  const stageRef = useRef(null)

  const handleHeroMove = (event) => {
    if (event.pointerType === 'touch') return
    if (typeof document !== 'undefined' && document.documentElement.dataset.ui3d === 'false') return
    const panel = leftPanelRef.current
    const stage = stageRef.current
    if (!panel || !stage) return

    const rect = panel.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    const rotY = ((px - 0.5) * 20).toFixed(2)
    const rotX = ((0.5 - py) * 16).toFixed(2)

    stage.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg)`
    panel.style.setProperty('--spot-x', `${Math.round(px * 100)}%`)
    panel.style.setProperty('--spot-y', `${Math.round(py * 100)}%`)
  }

  const handleHeroLeave = () => {
    if (stageRef.current) stageRef.current.style.transform = ''
  }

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
      <div className="card-3d w-full max-w-5xl grid lg:grid-cols-[1.08fr_1fr] overflow-hidden rounded-3xl border border-gray-200/70 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-2xl animate-modalPop">
        {/* Cột trái: Sân khấu 3D tương tác & Điểm nổi bật (Desktop) */}
        <section
          ref={leftPanelRef}
          onPointerMove={handleHeroMove}
          onPointerLeave={handleHeroLeave}
          className="hidden lg:flex flex-col justify-between p-9 text-white relative overflow-hidden bg-sage"
          style={{
            backgroundImage:
              'radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 42%), rgba(255,255,255,0.22), transparent 70%)'
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/15 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-black/20 blur-2xl"
          />

          {/* Header thương hiệu */}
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

            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-3 py-1 text-[11px] font-bold text-white/95 backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-amber-200" /> Smart Jars 3D
            </span>
          </div>

          {/* Sân khấu Hũ thủy tinh & Thẻ kính 3D đa lớp xoay theo chuột */}
          <AuthHero3DShowcase stageRef={stageRef} />

          {/* Thông điệp & 3 thẻ tính năng gọn sắc nét */}
          <div className="relative space-y-4">
            <div>
              <h2 className="text-2xl font-extrabold leading-snug tracking-tight">
                Làm chủ từng khoản thu chi, nhìn rõ mục tiêu đầy dần mỗi ngày.
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {highlights.map(({ Icon, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]"
                >
                  <span className="icon-tile-3d mb-2 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/18">
                    <Icon className="h-4 w-4 text-white" strokeWidth={2.1} />
                  </span>
                  <div className="text-xs font-extrabold leading-snug">{title}</div>
                  <div className="text-[11px] text-white/75 mt-0.5 leading-snug">{desc}</div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-white/65 pt-1">
              © {new Date().getFullYear()} FinTrack · Personal Finance &amp; Savings Jars
            </p>
          </div>
        </section>

        {/* Cột phải: Form Đăng nhập / Đăng ký / Quên mật khẩu */}
        <section className="p-6 sm:p-9 lg:p-10 flex flex-col justify-center">
          {/* Logo hiển thị riêng trên Mobile / Tablet */}
          <div className="lg:hidden mb-6 text-center">
            <span className="icon-tile-3d inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-white shadow-md">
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
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-mist p-1 dark:bg-gray-800 shadow-inner">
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
