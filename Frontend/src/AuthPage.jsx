import { useState } from 'react'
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
    setBusy(true); setError(''); setSuccess('')
    try {
      const result = await authRequest('/login', login)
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
    if (register.password !== register.confirmPassword) return setError('Mật khẩu nhập lại không khớp.')
    if (!/^\d{4,6}$/.test(register.pincode)) return setError('Mã PIN phải gồm 4–6 chữ số.')
    if (register.pincode !== register.confirmPincode) return setError('Mã PIN nhập lại không khớp.')
    setBusy(true)
    try {
      await authRequest('/register', register)
      setSuccess('Đăng ký thành công. Bạn có thể đăng nhập ngay.')
      setLogin({ username: register.username, password: '' })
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
    if (!/^\d{4,6}$/.test(reset.pincode)) return setError('Mã PIN phải gồm 4–6 chữ số.')
    if (reset.newPassword.length < 6) return setError('Mật khẩu mới cần ít nhất 6 ký tự.')
    if (reset.newPassword !== reset.confirmPassword) return setError('Mật khẩu nhập lại không khớp.')
    setBusy(true)
    try {
      await authRequest('/forgot-password', reset)
      setSuccess('Đã đổi mật khẩu thành công. Hãy đăng nhập bằng mật khẩu mới.')
      setLogin({ username: reset.username, password: '' })
      setReset({ username: '', pincode: '', newPassword: '', confirmPassword: '' })
      setMode('login')
    } catch (ex) {
      setError(ex.message)
    } finally {
      setBusy(false)
    }
  }

  const inputClass = 'mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm text-ink outline-none transition focus:border-sage focus:ring-2 focus:ring-sage/20 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100'
  const labelClass = 'block text-sm font-semibold text-gray-600 dark:text-gray-300'

  return (
    <div className="min-h-screen bg-mist px-4 py-8 text-ink dark:bg-gray-950 dark:text-gray-100">
      <div className="mx-auto max-w-md">
        <div className="mb-6 text-center">
          <div className="text-4xl">💚</div>
          <h1 className="mt-2 text-3xl font-extrabold">FinTrack</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Quản lý tài chính cá nhân</p>
        </div>

        <div className="rounded-3xl border border-gray-100 bg-white p-5 shadow-xl dark:border-gray-800 dark:bg-gray-900 sm:p-7">
          {mode !== 'reset' && (
            <div className="mb-5 grid grid-cols-2 rounded-xl bg-mist p-1 dark:bg-gray-800">
              <button type="button" onClick={() => switchMode('login')} className={`rounded-lg py-2.5 text-sm font-bold ${mode === 'login' ? 'bg-white shadow-sm dark:bg-gray-900' : 'text-gray-500'}`}>Đăng nhập</button>
              <button type="button" onClick={() => switchMode('register')} className={`rounded-lg py-2.5 text-sm font-bold ${mode === 'register' ? 'bg-white shadow-sm dark:bg-gray-900' : 'text-gray-500'}`}>Đăng ký</button>
            </div>
          )}

          {mode === 'reset' && (
            <div className="mb-5">
              <h2 className="text-xl font-extrabold">Quên mật khẩu</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Nhập username và mã PIN đã đăng ký.</p>
            </div>
          )}

          {error && <p role="alert" className="mb-4 rounded-xl bg-alert/10 px-3 py-2.5 text-sm font-semibold text-alert">{error}</p>}
          {success && <p role="status" className="mb-4 rounded-xl bg-sage/10 px-3 py-2.5 text-sm font-semibold text-sage">{success}</p>}

          {mode === 'login' && (
            <form onSubmit={submitLogin} className="space-y-4">
              <label className={labelClass}>Tên đăng nhập
                <input className={inputClass} value={login.username} onChange={(e) => setLogin({ ...login, username: e.target.value })} autoComplete="username" required />
              </label>
              <label className={labelClass}>Mật khẩu
                <input type="password" className={inputClass} value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} autoComplete="current-password" required />
              </label>
              <button disabled={busy} className="w-full rounded-xl bg-sage py-3 font-bold text-white transition hover:opacity-90 disabled:opacity-60">{busy ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
              <button type="button" onClick={() => switchMode('reset')} className="w-full text-sm font-semibold text-sage hover:underline">Quên mật khẩu?</button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={submitRegister} className="space-y-3.5">
              <label className={labelClass}>Tên đăng nhập <span className="text-alert">*</span>
                <input className={inputClass} value={register.username} onChange={(e) => setRegister({ ...register, username: e.target.value })} autoComplete="username" required />
              </label>
              <label className={labelClass}>Mật khẩu <span className="text-alert">*</span>
                <input type="password" className={inputClass} value={register.password} onChange={(e) => setRegister({ ...register, password: e.target.value })} autoComplete="new-password" minLength="6" required />
              </label>
              <label className={labelClass}>Nhập lại mật khẩu <span className="text-alert">*</span>
                <input type="password" className={inputClass} value={register.confirmPassword} onChange={(e) => setRegister({ ...register, confirmPassword: e.target.value })} autoComplete="new-password" required />
              </label>
              <label className={labelClass}>Họ tên <span className="text-alert">*</span>
                <input className={inputClass} value={register.fullName} onChange={(e) => setRegister({ ...register, fullName: e.target.value })} required />
              </label>
              <label className={labelClass}>Ngày sinh <span className="text-alert">*</span>
                <input type="date" className={inputClass} max={localDateKey()} value={register.birthDate} onChange={(e) => setRegister({ ...register, birthDate: e.target.value })} required />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>Email (không bắt buộc)
                  <input type="email" className={inputClass} value={register.email} onChange={(e) => setRegister({ ...register, email: e.target.value })} autoComplete="email" />
                </label>
                <label className={labelClass}>Số điện thoại (không bắt buộc)
                  <input type="tel" className={inputClass} value={register.phone} onChange={(e) => setRegister({ ...register, phone: e.target.value })} autoComplete="tel" />
                </label>
              </div>
              <label className={labelClass}>Mã PIN khôi phục <span className="text-alert">*</span>
                <input type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength="6" className={inputClass} value={register.pincode} onChange={(e) => setRegister({ ...register, pincode: e.target.value.replace(/\D/g, '') })} placeholder="4–6 chữ số" required />
              </label>
              <label className={labelClass}>Nhập lại mã PIN <span className="text-alert">*</span>
                <input type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength="6" className={inputClass} value={register.confirmPincode} onChange={(e) => setRegister({ ...register, confirmPincode: e.target.value.replace(/\D/g, '') })} required />
              </label>
              <button disabled={busy} className="w-full rounded-xl bg-sage py-3 font-bold text-white disabled:opacity-60">{busy ? 'Đang đăng ký...' : 'Tạo tài khoản'}</button>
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
              <button disabled={busy} className="w-full rounded-xl bg-sage py-3 font-bold text-white disabled:opacity-60">{busy ? 'Đang cập nhật...' : 'Lưu mật khẩu mới'}</button>
              <button type="button" onClick={() => switchMode('login')} className="w-full text-sm font-semibold text-gray-500 hover:underline">Quay lại đăng nhập</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
