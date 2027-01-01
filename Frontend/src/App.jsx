import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  LogOut,
  Maximize2,
  Moon,
  Palette,
  PiggyBank,
  Plus,
  Sun,
  UserRound,
  Wallet,
  Zap
} from 'lucide-react'
import { AUTH_STORAGE_KEY, UNAUTHORIZED_EVENT, getDashboard, getTransactions, isTokenExpired } from './api'
import { localDateKey } from './dateUtils'
import { Dashboard, Transactions, Budgets, Jars } from './pages'
import QuickAdd from './QuickAdd'
import AuthPage from './AuthPage'
import ProfileModal from './components/ProfileModal'
import { BackgroundEffect, PersonalizePanel, usePersonalization } from './Personalize'

const navItems = [
  { to: '/', Icon: LayoutDashboard, label: 'Tổng quan', shortLabel: 'Tổng quan', subtitle: 'Toàn cảnh tài chính cá nhân của bạn' },
  { to: '/transactions', Icon: ArrowLeftRight, label: 'Giao dịch', shortLabel: 'Giao dịch', subtitle: 'Theo dõi và quản lý thu chi hàng ngày' },
  { to: '/budgets', Icon: Zap, label: 'Ngân sách', shortLabel: 'Ngân sách', subtitle: 'Thiết lập hạn mức và kiểm soát chi tiêu' },
  { to: '/jars', Icon: PiggyBank, label: 'Hũ tiết kiệm', shortLabel: 'Hũ tiết kiệm', subtitle: 'Tích lũy cho các mục tiêu quan trọng' }
]

const WEEKDAYS_VI = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

function formatTodayVi() {
  const now = new Date()
  const day = String(now.getDate()).padStart(2, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${WEEKDAYS_VI[now.getDay()]}, ${day}/${month}/${now.getFullYear()}`
}

function NotificationBell() {
  const [open, setOpen] = useState(false)
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })
  const { data: txs = [] } = useQuery({ queryKey: ['transactions'], queryFn: getTransactions })

  useEffect(() => {
    if (!open) return undefined
    const dismiss = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setOpen(false)
      if (event.type === 'pointerdown' && !event.target.closest('[data-notif-bell]')) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
    }
  }, [open])

  const todayStr = localDateKey()
  const [ty, tm, td] = todayStr.split('-').map(Number)
  const todayDate = new Date(ty, tm - 1, td)

  const alerts = []
  for (const b of data?.budgets || []) {
    if (b.warning_level === 'exceeded') {
      alerts.push({
        id: `b-exc-${b.id}`,
        tone: 'alert',
        title: `Vượt hạn mức ${b.category?.name || 'Chi tiêu'}`,
        detail: `Đã dùng ${b.percent_used}% (${b.period_type === 'daily' ? 'Hôm nay' : 'Tháng này'})`,
        to: '/budgets'
      })
    } else if (b.warning_level === 'warning') {
      alerts.push({
        id: `b-warn-${b.id}`,
        tone: 'amber',
        title: `Sắp chạm hạn mức ${b.category?.name || 'Chi tiêu'}`,
        detail: `Đã dùng ${b.percent_used}% (${b.period_type === 'daily' ? 'Hôm nay' : 'Tháng này'})`,
        to: '/budgets'
      })
    }
  }

  for (const j of data?.jars || []) {
    if (!j.deadline || (j.target_amount > 0 && j.current_amount >= j.target_amount)) continue
    const [dy, dm, dd] = j.deadline.split('-').map(Number)
    if (!dy || !dm || !dd) continue
    const diffDays = Math.round((new Date(dy, dm - 1, dd) - todayDate) / 86400000)
    if (diffDays <= 30) {
      const pct = j.target_amount > 0 ? Math.round((j.current_amount / j.target_amount) * 100) : 0
      alerts.push({
        id: `jar-${j.id}`,
        tone: diffDays < 0 ? 'alert' : 'amber',
        title: `Hũ "${j.name}" ${diffDays < 0 ? `quá hạn ${Math.abs(diffDays)} ngày` : diffDays === 0 ? 'đến hạn hôm nay' : `còn ${diffDays} ngày`}`,
        detail: `Tiến độ hiện tại: ${pct}%`,
        to: '/jars'
      })
    }
  }

  const futureTxs = txs.filter((tx) => typeof tx.date === 'string' && tx.date > todayStr)
  if (futureTxs.length > 0) {
    alerts.push({
      id: 'future-txs',
      tone: 'sage',
      title: `Có ${futureTxs.length} giao dịch ngày tương lai`,
      detail: `Gần nhất vào ngày ${futureTxs[futureTxs.length - 1].date}`,
      to: '/transactions'
    })
  }

  return (
    <div className="relative" data-notif-bell>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Trung tâm thông báo"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-mist dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer"
      >
        <Bell className="h-4.5 w-4.5" strokeWidth={2.1} />
        {alerts.length > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[1.125rem] items-center justify-center rounded-full bg-alert px-1 text-[10px] font-extrabold text-white shadow-sm">
            {alerts.length > 9 ? '9+' : alerts.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-3 text-ink dark:text-gray-100 shadow-2xl animate-modalPop z-50">
          <div className="flex items-center justify-between px-1 pb-2 border-b border-gray-100 dark:border-gray-800">
            <span className="text-sm font-extrabold text-ink">Thông báo</span>
            <span className="text-[11px] font-semibold text-gray-400">{alerts.length} mục</span>
          </div>

          {alerts.length === 0 ? (
            <div className="py-6 text-center space-y-1">
              <CheckCircle2 className="mx-auto h-6 w-6 text-sage" />
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                Mọi thứ đều ổn định!
              </p>
            </div>
          ) : (
            <div className="mt-2 max-h-72 overflow-y-auto space-y-1.5">
              {alerts.map((a) => (
                <Link
                  key={a.id}
                  to={a.to}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-3 py-2.5 hover:bg-mist/70 dark:hover:bg-gray-800/70 transition-colors"
                >
                  <div className={`text-xs font-bold ${
                    a.tone === 'alert' ? 'text-alert' : a.tone === 'amber' ? 'text-amber' : 'text-sage'
                  }`}>
                    {a.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-gray-400">{a.detail}</div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ContentTopBar() {
  const { pathname } = useLocation()
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })

  const activeItem = navItems.find((item) => item.to === pathname) || navItems[0]
  const ActiveIcon = activeItem.Icon
  const budgets = data?.budgets || []
  const exceededCount = budgets.filter((b) => b.warning_level === 'exceeded').length
  const warningCount = budgets.filter((b) => b.warning_level === 'warning').length
  const alertTotal = exceededCount + warningCount

  return (
    <div className="card-3d hidden lg:flex items-center justify-between gap-4 mb-5 rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-5 py-3 shadow-sm transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <span className="icon-tile-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage/12 text-sage">
          <ActiveIcon className="h-5 w-5" strokeWidth={2.2} />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-extrabold text-ink leading-tight truncate">{activeItem.label}</h2>
          <p className="text-xs text-gray-400 truncate">{activeItem.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {alertTotal > 0 ? (
          <Link
            to="/budgets"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-opacity hover:opacity-85 ${
              exceededCount > 0 ? 'bg-alert/15 text-alert' : 'bg-amber/15 text-amber'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>
              {exceededCount > 0
                ? `${exceededCount} hạn mức đã vượt`
                : `${warningCount} hạn mức sắp vượt`}
            </span>
          </Link>
        ) : budgets.length > 0 ? (
          <Link
            to="/budgets"
            className="inline-flex items-center gap-1.5 rounded-xl bg-sage/12 px-3 py-1.5 text-xs font-bold text-sage hover:opacity-85 transition-opacity"
          >
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2.2} />
            <span>Ngân sách ổn định</span>
          </Link>
        ) : null}

        <NotificationBell />

        <div className="inline-flex items-center gap-1.5 rounded-xl bg-mist dark:bg-gray-800 px-3 py-1.5 text-xs font-semibold text-gray-600 dark:text-gray-300">
          <Calendar className="h-3.5 w-3.5 text-gray-400" strokeWidth={2} />
          <span>{formatTodayVi()}</span>
        </div>
      </div>
    </div>
  )
}

function AccountMenu({
  displayName, username, userInitial, accentColor, isDark, setIsDark,
  layoutWidth, onToggleLayoutWidth, onOpenProfile,
  open, setOpen, onPersonalize, onLogout, placement = 'down', showName = true, fullWidth = false
}) {
  const panelPosition =
    placement === 'up'
      ? 'bottom-full left-0 mb-2 w-full min-w-[15rem]'
      : 'top-full right-0 mt-2 w-60'

  return (
    <div className={`relative ${fullWidth ? 'w-full' : ''}`} data-account-menu>
      <button
        type="button"
        onClick={() => setOpen((visible) => !visible)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`flex items-center gap-2.5 rounded-xl border border-gray-200/80 dark:border-gray-700 bg-mist/60 dark:bg-gray-800/80 pl-1.5 pr-2.5 py-1.5 text-ink hover:bg-mist dark:hover:bg-gray-800 transition-all cursor-pointer ${
          fullWidth ? 'w-full' : ''
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sage text-xs font-extrabold text-white shadow-xs">
          {userInitial}
        </span>
        {showName && (
          <span className="min-w-0 flex-1 text-left">
            <span className="block truncate text-xs font-bold text-ink">{displayName}</span>
            {username && <span className="block truncate text-[10px] text-gray-400">@{username}</span>}
          </span>
        )}
        {placement === 'up' ? (
          <ChevronUp className="h-3.5 w-3.5 text-gray-400 shrink-0" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-gray-400 shrink-0" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Menu tài khoản và giao diện"
          className={`absolute ${panelPosition} rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-2 text-ink dark:text-gray-100 shadow-2xl animate-modalPop z-50`}
        >
          <div className="px-3 py-2.5 border-b border-gray-100 dark:border-gray-800">
            <div className="truncate text-sm font-bold text-ink">{displayName}</div>
            {username && <div className="truncate text-xs text-gray-400">@{username}</div>}
          </div>

          <div className="py-1 space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onOpenProfile()
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold hover:bg-mist dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <UserRound className="h-4 w-4 text-gray-400" />
              Hồ sơ &amp; Bảo mật
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                onPersonalize()
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold hover:bg-mist dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Palette className="h-4 w-4 text-gray-400" />
                Cá nhân hóa giao diện
              </span>
              <span
                className="h-3.5 w-3.5 rounded-full border border-black/10 dark:border-white/20 shrink-0"
                style={{ backgroundColor: accentColor }}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={onToggleLayoutWidth}
              className="hidden lg:flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold hover:bg-mist dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Maximize2 className="h-4 w-4 text-gray-400" />
                Độ rộng giao diện
              </span>
              <span className="text-[11px] font-bold text-sage">
                {layoutWidth === 'compact' ? 'Gọn' : 'Rộng'}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => setIsDark((dark) => !dark)}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold hover:bg-mist dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                {isDark ? (
                  <Sun className="h-4 w-4 text-amber" />
                ) : (
                  <Moon className="h-4 w-4 text-gray-400" />
                )}
                {isDark ? 'Giao diện sáng' : 'Giao diện tối'}
              </span>
              <span className="text-[11px] text-gray-400">{isDark ? 'Đang tối' : 'Đang sáng'}</span>
            </button>
          </div>

          <div className="pt-1 border-t border-gray-100 dark:border-gray-800">
            <button
              type="button"
              role="menuitem"
              onClick={onLogout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-alert hover:bg-alert/10 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function AnimatedRoutes() {
  const { pathname } = useLocation()
  return (
    <div key={pathname} className="animate-pageIn">
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/budgets" element={<Budgets />} />
        <Route path="/jars" element={<Jars />} />
      </Routes>
    </div>
  )
}

export default function App() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [showAccountMenu, setShowAccountMenu] = useState(false)

  const [authenticatedUser, setAuthenticatedUser] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')
      if (saved && (!saved.token || isTokenExpired(saved.token))) {
        localStorage.removeItem(AUTH_STORAGE_KEY)
        return null
      }
      return saved
    } catch {
      return null
    }
  })

  const [isDark, setIsDark] = useState(() => localStorage.getItem('fintrack_theme') === 'dark')
  const personalize = usePersonalization(isDark)
  const { preferences, setPreferences, setShowPersonalize, customEffectUrl } = personalize

  useEffect(() => {
    const root = document.documentElement
    if (isDark) {
      root.classList.add('dark')
      localStorage.setItem('fintrack_theme', 'dark')
    } else {
      root.classList.remove('dark')
      localStorage.setItem('fintrack_theme', 'light')
    }
  }, [isDark])

  // Backend trả 401 (token hết hạn / sai secret) -> tự đăng xuất
  useEffect(() => {
    const handleUnauthorized = () => {
      setAuthenticatedUser((current) => {
        if (current) setAuthNotice('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
        return null
      })
      setOpen(false)
      setShowProfile(false)
      queryClient.clear()
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [queryClient])

  useEffect(() => {
    if (!showAccountMenu) return undefined

    const dismissAccountMenu = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setShowAccountMenu(false)
      if (event.type === 'pointerdown' && !event.target.closest('[data-account-menu]')) {
        setShowAccountMenu(false)
      }
    }
    document.addEventListener('pointerdown', dismissAccountMenu)
    document.addEventListener('keydown', dismissAccountMenu)
    return () => {
      document.removeEventListener('pointerdown', dismissAccountMenu)
      document.removeEventListener('keydown', dismissAccountMenu)
    }
  }, [showAccountMenu])

  const handleAuthenticated = (user) => {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user))
    queryClient.clear()
    setAuthNotice('')
    setAuthenticatedUser(user)
  }

  const handleLogout = () => {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    queryClient.clear()
    setAuthNotice('')
    setShowAccountMenu(false)
    setShowPersonalize(false)
    setShowProfile(false)
    setAuthenticatedUser(null)
  }

  if (!authenticatedUser) {
    return <AuthPage onAuthenticated={handleAuthenticated} initialError={authNotice} />
  }

  const displayName = authenticatedUser.fullName || authenticatedUser.username || 'Tài khoản'
  const userInitial = displayName.trim().charAt(0).toUpperCase() || 'U'

  const accountMenuProps = {
    displayName,
    username: authenticatedUser.username,
    userInitial,
    accentColor: preferences.color,
    isDark,
    setIsDark,
    layoutWidth: preferences.layoutWidth,
    onToggleLayoutWidth: () =>
      setPreferences((current) => ({
        ...current,
        layoutWidth: current.layoutWidth === 'compact' ? 'wide' : 'compact'
      })),
    onOpenProfile: () => setShowProfile(true),
    open: showAccountMenu,
    setOpen: setShowAccountMenu,
    onPersonalize: () => setShowPersonalize((visible) => !visible),
    onLogout: handleLogout
  }

  return (
    <>
      <BackgroundEffect
        type={preferences.effect}
        customSrc={customEffectUrl}
        settings={preferences.effectSettings[preferences.effect]}
      />

      <div className="relative z-10 min-h-screen">
        {/* ===== Sidebar trái (màn hình lớn) ===== */}
        <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-72 xl:w-80 p-4">
          <div className="card-3d flex h-full flex-col rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm transition-colors">
            <Link to="/" className="flex items-center gap-3 px-2 py-1.5 group">
              <span className="icon-tile-3d flex h-10 w-10 items-center justify-center rounded-xl bg-sage text-white shadow-sm transition-transform group-hover:scale-105">
                <Wallet className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <span>
                <span className="block text-xl font-extrabold leading-tight text-ink tracking-tight">FinTrack</span>
                <span className="block text-xs font-medium text-gray-400">Quản lý tài chính cá nhân</span>
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setOpen(true)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-sage py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-sage/90 hover:shadow-lg active:scale-95 cursor-pointer"
            >
              <Plus className="h-4.5 w-4.5" strokeWidth={2.6} />
              <span>Thêm giao dịch</span>
            </button>

            <div className="mt-6 mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Menu chính
            </div>
            <nav aria-label="Điều hướng chính" className="flex flex-col gap-1.5 text-sm font-semibold">
              {navItems.map((item) => {
                const Icon = item.Icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-4 py-3 transition-all ${
                        isActive
                          ? 'bg-ink text-white shadow-sm'
                          : 'text-gray-500 dark:text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink dark:hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={2.1} />
                    <span>{item.label}</span>
                  </NavLink>
                )
              })}
            </nav>

            <div className="mt-auto space-y-2.5 pt-4 border-t border-gray-100 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
                className="flex w-full items-center justify-between rounded-xl bg-mist dark:bg-gray-800 px-4 py-2.5 text-xs font-semibold text-ink hover:opacity-80 transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  {isDark ? (
                    <Sun className="h-4 w-4 text-amber" strokeWidth={2.2} />
                  ) : (
                    <Moon className="h-4 w-4 text-gray-500" strokeWidth={2.1} />
                  )}
                  {isDark ? 'Giao diện sáng' : 'Giao diện tối'}
                </span>
              </button>
              <AccountMenu {...accountMenuProps} placement="up" fullWidth />
            </div>
          </div>
        </aside>

        <div className="lg:pl-72 xl:pl-80">
          {/* ===== Header gọn (chỉ mobile / tablet) ===== */}
          <header className="lg:hidden relative z-30 mx-4 mt-4 sm:mx-6 sm:mt-6 flex items-center justify-between gap-3 rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 px-4 py-3 shadow-sm transition-colors">
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sage text-white">
                <Wallet className="h-4.5 w-4.5" strokeWidth={2.2} />
              </span>
              <h1 className="text-xl font-extrabold text-ink tracking-tight">FinTrack</h1>
            </Link>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDark(!isDark)}
                aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
                className="p-2.5 rounded-xl bg-mist dark:bg-gray-800 text-ink hover:opacity-80 transition-all cursor-pointer"
              >
                {isDark ? (
                  <Sun className="h-4 w-4 text-amber" />
                ) : (
                  <Moon className="h-4 w-4 text-gray-500" />
                )}
              </button>
              <AccountMenu {...accountMenuProps} placement="down" showName={false} />
            </div>
          </header>

          <main
            className={`mx-auto w-full p-4 sm:p-6 lg:px-8 lg:py-5 pb-28 lg:pb-10 transition-[max-width] duration-200 ${
              preferences.layoutWidth === 'compact' ? 'max-w-4xl' : 'max-w-none'
            }`}
          >
            <ContentTopBar />
            <AnimatedRoutes />
          </main>
        </div>

        <PersonalizePanel state={personalize} />

        {/* ===== Bottom Nav (mobile / tablet) ===== */}
        <nav
          aria-label="Điều hướng di động"
          className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-gray-200/80 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgb(0_0_0/0.06)]"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 items-center">
            {navItems.slice(0, 2).map((item) => {
              const Icon = item.Icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-bold transition-colors ${
                      isActive ? 'text-sage' : 'text-gray-400 dark:text-gray-500 hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-5 w-5" strokeWidth={2} />
                  <span className="mt-0.5 truncate">{item.shortLabel}</span>
                </NavLink>
              )
            })}

            <div className="flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Thêm giao dịch mới"
                className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-sage text-white shadow-lg ring-4 ring-mist dark:ring-gray-950 active:scale-95 transition-transform cursor-pointer"
              >
                <Plus className="h-6 w-6" strokeWidth={2.6} />
              </button>
            </div>

            {navItems.slice(2).map((item) => {
              const Icon = item.Icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-bold transition-colors ${
                      isActive ? 'text-sage' : 'text-gray-400 dark:text-gray-500 hover:text-ink'
                    }`
                  }
                >
                  <Icon className="h-5 w-5" strokeWidth={2} />
                  <span className="mt-0.5 truncate">{item.shortLabel}</span>
                </NavLink>
              )
            })}
          </div>
        </nav>

        {open && <QuickAdd onClose={() => setOpen(false)} />}
        {showProfile && (
          <ProfileModal
            onClose={() => setShowProfile(false)}
            onProfileUpdated={(updated) => {
              setAuthenticatedUser((current) => {
                const next = { ...current, fullName: updated.fullName }
                localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next))
                return next
              })
            }}
            onTokenUpdated={(newToken) => {
              setAuthenticatedUser((current) => {
                const next = { ...current, token: newToken }
                localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next))
                return next
              })
            }}
            onAccountDeleted={handleLogout}
          />
        )}
      </div>
    </>
  )
}
