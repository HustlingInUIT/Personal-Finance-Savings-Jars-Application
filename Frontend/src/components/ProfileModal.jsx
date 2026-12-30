import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, KeyRound, RotateCcw, ShieldCheck, Tags, Trash2, UserRound, X } from 'lucide-react'
import { changePassword, changePin, deleteAccount, getProfile, resetUserData, updateProfile } from '../api'
import { localDateKey } from '../dateUtils'
import { useFeedback } from '../Feedback'
import CategoryManagerTab from './CategoryManagerTab'

export default function ProfileModal({ onClose, onProfileUpdated, onTokenUpdated, onAccountDeleted }) {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const [tab, setTab] = useState('profile') // 'profile' | 'security'

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: getProfile
  })

  const [form, setForm] = useState({ fullName: '', birthDate: '', email: '', phone: '' })
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [pin, setPin] = useState({ currentPassword: '', newPin: '', confirmPin: '' })
  const [dangerPassword, setDangerPassword] = useState('')
  const [dangerError, setDangerError] = useState('')
  const [pwdError, setPwdError] = useState('')
  const [pinError, setPinError] = useState('')

  useEffect(() => {
    if (profile) {
      setForm({
        fullName: profile.fullName || '',
        birthDate: profile.birthDate || '',
        email: profile.email || '',
        phone: profile.phone || ''
      })
    }
  }, [profile])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const profileM = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => {
      onProfileUpdated?.(updated)
      toast.success('Đã cập nhật hồ sơ cá nhân!')
    },
    onError: (err) => toast.error(err.message)
  })

  const pwdM = useMutation({
    mutationFn: changePassword,
    onSuccess: (res) => {
      if (res?.token) onTokenUpdated?.(res.token)
      setPwd({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPwdError('')
      toast.success(res?.message || 'Đã đổi mật khẩu thành công!')
    },
    onError: (err) => setPwdError(err.message)
  })

  const pinM = useMutation({
    mutationFn: changePin,
    onSuccess: (res) => {
      setPin({ currentPassword: '', newPin: '', confirmPin: '' })
      setPinError('')
      toast.success(res?.message || 'Đã cập nhật mã PIN khôi phục!')
    },
    onError: (err) => setPinError(err.message)
  })

  const resetDataM = useMutation({
    mutationFn: resetUserData,
    onSuccess: (res) => {
      qc.invalidateQueries()
      setDangerPassword('')
      setDangerError('')
      toast.success(res?.message || 'Đã đặt lại toàn bộ dữ liệu giao dịch.')
    },
    onError: (err) => setDangerError(err.message)
  })

  const deleteAccM = useMutation({
    mutationFn: deleteAccount,
    onSuccess: (res) => {
      toast.success(res?.message || 'Đã xóa tài khoản.')
      onAccountDeleted?.()
    },
    onError: (err) => setDangerError(err.message)
  })

  const handleResetData = async () => {
    setDangerError('')
    if (!dangerPassword) {
      setDangerError('Vui lòng nhập mật khẩu hiện tại để xác nhận.')
      return
    }
    const ok = await confirmDialog({
      title: 'Đặt lại toàn bộ dữ liệu?',
      message: 'Tất cả giao dịch, ngân sách và hũ tiết kiệm của bạn sẽ bị xóa vĩnh viễn. Danh mục và tài khoản vẫn được giữ nguyên.',
      confirmLabel: 'Đặt lại dữ liệu',
      tone: 'danger'
    })
    if (ok) resetDataM.mutate(dangerPassword)
  }

  const handleDeleteAccount = async () => {
    setDangerError('')
    if (!dangerPassword) {
      setDangerError('Vui lòng nhập mật khẩu hiện tại để xác nhận xóa tài khoản.')
      return
    }
    const ok = await confirmDialog({
      title: 'Xóa vĩnh viễn tài khoản?',
      message: 'Hành động này không thể hoàn tác. Toàn bộ hồ sơ, danh mục, giao dịch, ngân sách và hũ tiết kiệm sẽ bị xóa hoàn toàn.',
      confirmLabel: 'Xóa tài khoản',
      tone: 'danger'
    })
    if (ok) deleteAccM.mutate(dangerPassword)
  }

  const handleProfileSubmit = (event) => {
    event.preventDefault()
    if (!form.fullName.trim() || profileM.isPending) return
    profileM.mutate({
      fullName: form.fullName.trim(),
      birthDate: form.birthDate,
      email: form.email.trim(),
      phone: form.phone.trim()
    })
  }

  const handlePasswordSubmit = (event) => {
    event.preventDefault()
    setPwdError('')
    if (pwd.newPassword.length < 6) return setPwdError('Mật khẩu mới cần ít nhất 6 ký tự.')
    if (pwd.newPassword !== pwd.confirmPassword) return setPwdError('Mật khẩu nhập lại không khớp.')
    pwdM.mutate({
      currentPassword: pwd.currentPassword,
      newPassword: pwd.newPassword
    })
  }

  const handlePinSubmit = (event) => {
    event.preventDefault()
    setPinError('')
    if (!/^\d{4,6}$/.test(pin.newPin)) return setPinError('Mã PIN mới phải gồm 4–6 chữ số.')
    if (pin.newPin !== pin.confirmPin) return setPinError('Mã PIN nhập lại không khớp.')
    pinM.mutate({
      currentPassword: pin.currentPassword,
      newPin: pin.newPin
    })
  }

  const inputClass =
    'mt-1 w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2.5 text-sm text-ink outline-none focus:border-sage transition-colors'
  const labelClass = 'block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide'

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-3 animate-fadeIn"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Hồ sơ và bảo mật tài khoản"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 sm:p-6 text-ink dark:text-gray-100 space-y-5 shadow-2xl animate-modalPop"
      >
        <div className="flex items-start justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-3.5">
          <div>
            <h3 className="text-lg font-extrabold text-ink">Hồ sơ &amp; Bảo mật</h3>
            {profile?.username && (
              <p className="text-xs text-gray-400 mt-0.5">Tài khoản @{profile.username}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Tab chuyển đổi */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-mist dark:bg-gray-800 p-1">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
              tab === 'profile' ? 'bg-white dark:bg-gray-900 text-ink shadow-sm' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <UserRound className="h-3.5 w-3.5" /> Hồ sơ
          </button>
          <button
            type="button"
            onClick={() => setTab('categories')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
              tab === 'categories' ? 'bg-white dark:bg-gray-900 text-ink shadow-sm' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <Tags className="h-3.5 w-3.5" /> Danh mục
          </button>
          <button
            type="button"
            onClick={() => setTab('security')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
              tab === 'security' ? 'bg-white dark:bg-gray-900 text-ink shadow-sm' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" /> Bảo mật
          </button>
        </div>

        {tab === 'categories' ? (
          <CategoryManagerTab />
        ) : tab === 'profile' ? (
          isLoading ? (
            <p className="py-6 text-center text-sm text-gray-400">Đang tải thông tin tài khoản...</p>
          ) : (
            <form onSubmit={handleProfileSubmit} className="space-y-3.5">
              <label className={labelClass}>
                Họ tên <span className="text-alert">*</span>
                <input
                  className={inputClass}
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  maxLength={100}
                  required
                />
              </label>

              <label className={labelClass}>
                Ngày sinh <span className="text-alert">*</span>
                <input
                  type="date"
                  className={inputClass}
                  min="1900-01-01"
                  max={localDateKey()}
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  required
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Email
                  <input
                    type="email"
                    className={inputClass}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    maxLength={150}
                    placeholder="email@example.com"
                  />
                </label>
                <label className={labelClass}>
                  Số điện thoại
                  <input
                    type="tel"
                    className={inputClass}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    maxLength={20}
                    placeholder="09xxxxxxxx"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={profileM.isPending}
                className="w-full rounded-xl bg-sage hover:bg-sage/90 py-3 font-bold text-sm text-white shadow-md transition-all disabled:opacity-40 cursor-pointer"
              >
                {profileM.isPending ? 'Đang lưu...' : 'Lưu thông tin hồ sơ'}
              </button>
            </form>
          )
        ) : (
          <div className="space-y-5">
            {/* Đổi mật khẩu */}
            <form onSubmit={handlePasswordSubmit} className="rounded-xl border border-gray-100 dark:border-gray-800 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <KeyRound className="h-4 w-4 text-sage" /> Đổi mật khẩu
              </div>
              <p className="text-[11px] text-gray-400">
                Khi đổi mật khẩu, mọi phiên đăng nhập cũ ở thiết bị khác sẽ tự động hết hiệu lực.
              </p>

              <label className={labelClass}>
                Mật khẩu hiện tại
                <input
                  type="password"
                  className={inputClass}
                  value={pwd.currentPassword}
                  onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
                  autoComplete="current-password"
                  required
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Mật khẩu mới
                  <input
                    type="password"
                    className={inputClass}
                    value={pwd.newPassword}
                    onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
                    minLength={6}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />
                </label>
                <label className={labelClass}>
                  Nhập lại mật khẩu mới
                  <input
                    type="password"
                    className={inputClass}
                    value={pwd.confirmPassword}
                    onChange={(e) => setPwd({ ...pwd, confirmPassword: e.target.value })}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />
                </label>
              </div>
              {pwdError && <p role="alert" className="text-xs font-semibold text-alert">{pwdError}</p>}
              <button
                type="submit"
                disabled={pwdM.isPending}
                className="w-full rounded-xl bg-ink hover:opacity-90 py-2.5 text-xs sm:text-sm font-bold text-white disabled:opacity-40 transition-all cursor-pointer"
              >
                {pwdM.isPending ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
              </button>
            </form>

            {/* Đổi mã PIN khôi phục */}
            <form onSubmit={handlePinSubmit} className="rounded-xl border border-gray-100 dark:border-gray-800 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-ink">
                <ShieldCheck className="h-4 w-4 text-sage" /> Đổi mã PIN khôi phục
              </div>

              <label className={labelClass}>
                Mật khẩu hiện tại
                <input
                  type="password"
                  className={inputClass}
                  value={pin.currentPassword}
                  onChange={(e) => setPin({ ...pin, currentPassword: e.target.value })}
                  autoComplete="current-password"
                  required
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelClass}>
                  Mã PIN mới (4–6 số)
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{4,6}"
                    maxLength={6}
                    className={inputClass}
                    value={pin.newPin}
                    onChange={(e) => setPin({ ...pin, newPin: e.target.value.replace(/\D/g, '') })}
                    required
                  />
                </label>
                <label className={labelClass}>
                  Nhập lại mã PIN mới
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{4,6}"
                    maxLength={6}
                    className={inputClass}
                    value={pin.confirmPin}
                    onChange={(e) => setPin({ ...pin, confirmPin: e.target.value.replace(/\D/g, '') })}
                    required
                  />
                </label>
              </div>
              {pinError && <p role="alert" className="text-xs font-semibold text-alert">{pinError}</p>}
              <button
                type="submit"
                disabled={pinM.isPending}
                className="w-full rounded-xl bg-sage hover:bg-sage/90 py-2.5 text-xs sm:text-sm font-bold text-white disabled:opacity-40 transition-all cursor-pointer"
              >
                {pinM.isPending ? 'Đang cập nhật...' : 'Cập nhật mã PIN'}
              </button>
            </form>

            {/* Vùng nguy hiểm: Đặt lại dữ liệu & Xóa tài khoản */}
            <div className="rounded-xl border border-alert/30 bg-alert/5 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-alert">
                <AlertTriangle className="h-4 w-4" /> Vùng nguy hiểm
              </div>
              <p className="text-[11px] leading-relaxed text-gray-500 dark:text-gray-400">
                Nhập mật khẩu hiện tại để xác nhận khi đặt lại toàn bộ dữ liệu giao dịch hoặc xóa vĩnh viễn tài khoản.
              </p>

              <label className={labelClass}>
                Mật khẩu xác nhận
                <input
                  type="password"
                  className={inputClass}
                  value={dangerPassword}
                  onChange={(e) => {
                    setDangerPassword(e.target.value)
                    if (dangerError) setDangerError('')
                  }}
                  placeholder="Nhập mật khẩu hiện tại..."
                  autoComplete="current-password"
                />
              </label>

              {dangerError && <p role="alert" className="text-xs font-semibold text-alert">{dangerError}</p>}

              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleResetData}
                  disabled={resetDataM.isPending || deleteAccM.isPending}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-alert/40 bg-white dark:bg-gray-900 py-2.5 text-xs font-bold text-alert hover:bg-alert/10 disabled:opacity-40 transition-all cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {resetDataM.isPending ? 'Đang đặt lại...' : 'Đặt lại dữ liệu'}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={resetDataM.isPending || deleteAccM.isPending}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-alert hover:opacity-90 py-2.5 text-xs font-bold text-white disabled:opacity-40 transition-all cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleteAccM.isPending ? 'Đang xóa...' : 'Xóa tài khoản'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
