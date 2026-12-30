import { useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AUTH_STORAGE_KEY, UNAUTHORIZED_EVENT, isTokenExpired } from './api'
import { Dashboard, Transactions, Budgets, Jars } from './pages'
import QuickAdd from './QuickAdd'
import AuthPage from './AuthPage'
import { BackgroundEffect, PersonalizePanel, usePersonalization } from './Personalize'

const navItems = [
  { to: '/', icon: '📊', label: 'Tổng quan', shortLabel: 'Tổng quan' },
  { to: '/transactions', icon: '📑', label: 'Giao dịch', shortLabel: 'Giao dịch' },
  { to: '/budgets', icon: '⚡', label: 'Ngân sách', shortLabel: 'Ngân sách' },
  { to: '/jars', icon: '🏺', label: 'Hũ tiết kiệm', shortLabel: 'Hũ tiết kiệm' }
]

export default function App() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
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
  const { preferences, setShowPersonalize, customEffectUrl } = personalize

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
    setAuthenticatedUser(null)
  }

  if (!authenticatedUser) {
    return <AuthPage onAuthenticated={handleAuthenticated} initialError={authNotice} />
  }

  const displayName = authenticatedUser.fullName || authenticatedUser.username || 'Tài khoản'
  const userInitial = displayName.trim().charAt(0).toUpperCase() || 'U'

  return (
    <>
      <BackgroundEffect
        type={preferences.effect}
        customSrc={customEffectUrl}
        settings={preferences.effectSettings[preferences.effect]}
      />

      <div className="relative z-10 mx-auto max-w-4xl p-4 sm:p-6 pb-28 min-h-screen transition-colors">
        <header className="relative z-30 flex items-center justify-between gap-3 bg-white dark:bg-gray-900 px-4 py-3 sm:p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-800 transition-colors">
          <Link to="/" className="flex items-center gap-2 shrink-0 group">
            <span className="text-2xl transition-transform group-hover:scale-105">💚</span>
            <h1 className="text-xl font-extrabold text-ink tracking-tight">FinTrack</h1>
          </Link>

          {/* Thanh điều hướng Desktop */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-1 rounded-xl bg-mist/70 dark:bg-gray-800/70 p-1 text-sm font-semibold"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-lg transition-all flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-ink text-white shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:bg-white/70 dark:hover:bg-gray-900/60 hover:text-ink dark:hover:text-white'
                  }`
                }
              >
                <span aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          {/* Cụm công cụ góc phải: Dark/Light + Menu Tài khoản */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDark(!isDark)}
              aria-label={isDark ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              title={isDark ? 'Chế độ sáng' : 'Chế độ tối'}
              className="p-2.5 rounded-xl bg-mist dark:bg-gray-800 text-ink hover:opacity-80 transition-all text-sm cursor-pointer"
            >
              {isDark ? '☀️' : '🌙'}
            </button>

            <div className="relative" data-account-menu>
              <button
                type="button"
                onClick={() => setShowAccountMenu((visible) => !visible)}
                aria-expanded={showAccountMenu}
                aria-haspopup="menu"
                className="flex items-center gap-2 rounded-xl border border-gray-200/80 dark:border-gray-700 bg-mist/60 dark:bg-gray-800/80 pl-1.5 pr-2.5 py-1.5 text-ink hover:bg-mist dark:hover:bg-gray-800 transition-all cursor-pointer"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sage text-xs font-extrabold text-white shadow-xs">
                  {userInitial}
                </span>
                <span className="hidden sm:inline max-w-28 truncate text-xs font-bold text-ink">
                  {displayName}
                </span>
                <span aria-hidden="true" className="text-[10px] text-gray-400">▾</span>
              </button>

              {showAccountMenu && (
                <div
                  role="menu"
                  aria-label="Menu tài khoản và giao diện"
                  className="absolute right-0 top-full mt-2 w-60 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-2 text-ink dark:text-gray-100 shadow-2xl animate-modalPop z-50"
                >
                  <div className="px-3 py-2.5 border-b border-gray-100 dark:border-gray-800">
                    <div className="truncate text-sm font-bold text-ink">{displayName}</div>
                    {authenticatedUser.username && (
                      <div className="truncate text-xs text-gray-400">@{authenticatedUser.username}</div>
                    )}
                  </div>

                  <div className="py-1 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowAccountMenu(false)
                        setShowPersonalize((visible) => !visible)
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold hover:bg-mist dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true">🎨</span> Cá nhân hóa giao diện
                      </span>
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/10 dark:border-white/20 shrink-0"
                        style={{ backgroundColor: preferences.color }}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setIsDark((dark) => !dark)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-semibold hover:bg-mist dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span aria-hidden="true">{isDark ? '☀️' : '🌙'}</span>
                        {isDark ? 'Giao diện sáng' : 'Giao diện tối'}
                      </span>
                      <span className="text-[11px] text-gray-400">{isDark ? 'Đang tối' : 'Đang sáng'}</span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-gray-100 dark:border-gray-800">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-alert hover:bg-alert/10 transition-colors cursor-pointer"
                    >
                      <span aria-hidden="true">🚪</span> Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mt-6">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/jars" element={<Jars />} />
          </Routes>
        </main>

        <PersonalizePanel state={personalize} />

        {/* Nút nổi Thêm giao dịch trên Desktop */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="hidden md:flex fixed bottom-6 right-6 bg-sage hover:bg-sage/90 text-white rounded-full px-6 py-3.5 font-bold shadow-xl hover:shadow-2xl transition-all items-center gap-2 z-40 active:scale-95 cursor-pointer"
        >
          <span className="text-xl leading-none">+</span> Thêm giao dịch
        </button>

        {/* Thanh điều hướng đáy (Bottom Nav) trên Mobile */}
        <nav
          aria-label="Điều hướng di động"
          className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-gray-200/80 dark:border-gray-800 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgb(0_0_0/0.06)]"
        >
          <div className="mx-auto grid max-w-md grid-cols-5 items-center">
            {navItems.slice(0, 2).map((item) => (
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
                <span className="text-lg leading-tight" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="mt-0.5 truncate">{item.shortLabel}</span>
              </NavLink>
            ))}

            <div className="flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label="Thêm giao dịch mới"
                className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-sage text-2xl font-bold text-white shadow-lg ring-4 ring-mist dark:ring-gray-950 active:scale-95 transition-transform cursor-pointer"
              >
                +
              </button>
            </div>

            {navItems.slice(2).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center py-1 rounded-xl text-[11px] font-bold transition-colors ${
                    isActive ? 'text-sage' : 'text-gray-400 dark:text-gray-500 hover:text-ink'
                  }`
                }
              >
                <span className="text-lg leading-tight" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="mt-0.5 truncate">{item.shortLabel}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        {open && <QuickAdd onClose={() => setOpen(false)} />}
      </div>
    </>
  )
}
