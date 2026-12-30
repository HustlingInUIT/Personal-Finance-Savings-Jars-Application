// App.jsx
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, Route, Routes } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AUTH_STORAGE_KEY, UNAUTHORIZED_EVENT, isTokenExpired } from './api'
import { Dashboard, Transactions, Budgets, Jars } from './pages'
import QuickAdd from './QuickAdd'
import AuthPage from './AuthPage'

const navItems = [
  { to: '/', icon: '📊', label: 'Tổng quan', shortLabel: 'Tổng quan' },
  { to: '/transactions', icon: '📑', label: 'Giao dịch', shortLabel: 'Giao dịch' },
  { to: '/budgets', icon: '⚡', label: 'Ngân sách', shortLabel: 'Ngân sách' },
  { to: '/jars', icon: '🏺', label: 'Hũ tiết kiệm', shortLabel: 'Hũ tiết kiệm' }
]

const hueNames = [
  'Đỏ', 'Đỏ cam', 'Cam', 'Hổ phách', 'Vàng', 'Vàng chanh',
  'Xanh non', 'Lá mạ', 'Xanh lá', 'Lục ngả lam', 'Lục bảo', 'Ngọc lục',
  'Ngọc lam', 'Cyan', 'Xanh biển', 'Xanh da trời', 'Xanh dương', 'Chàm',
  'Tím xanh', 'Tím', 'Tím hồng', 'Cánh sen', 'Hồng', 'Đỏ hồng'
]

const colorOptions = [
  ...hueNames.map((name, index) => ({ name, value: `hsl(${index * 15} 74% 42%)` })),
  { name: 'Xanh lá FinTrack', value: '#4f8a74' },
  { name: 'Than chì', value: '#374151' },
  { name: 'Xám', value: '#6b7280' },
  { name: 'Bạc', value: '#9ca3af' },
  { name: 'Nâu', value: '#795548' }
]

const effectOptions = [
  { id: 'none', name: 'Tắt hiệu ứng', icon: '○' },
  { id: 'sakura', name: 'Hoa anh đào', icon: '✿' },
  { id: 'snow', name: 'Tuyết rơi', icon: '❄' },
  { id: 'autumn', name: 'Lá thu', icon: '❧' }
]

const defaultEffectSettings = {
  sakura: { opacity: 24, size: 24, density: 18, speed: 24 },
  snow: { opacity: 24, size: 24, density: 18, speed: 24 },
  autumn: { opacity: 24, size: 24, density: 18, speed: 24 },
  custom: { opacity: 18, scale: 100 }
}

const defaultPreferences = { color: '#4f8a74', background: '', effect: 'none', effectName: '', effectSettings: defaultEffectSettings }

function sanitizeEffectSettings(settings = {}) {
  return Object.fromEntries(Object.entries(defaultEffectSettings).map(([effect, defaults]) => {
    const saved = settings?.[effect] || {}
    return [effect, Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
      const max = key === 'opacity' ? 50 : key === 'size' ? 48 : key === 'density' ? 36 : key === 'speed' ? 40 : 100
      const min = key === 'opacity' ? 5 : key === 'size' ? 8 : key === 'density' ? 6 : key === 'speed' ? 8 : 35
      const value = Number(saved[key])
      return [key, Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback]
    }))]
  }))
}

function openEffectDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('Trình duyệt không hỗ trợ lưu trữ hiệu ứng.'))
      return
    }

    const request = window.indexedDB.open('fintrack-personalization', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('effects')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function storeCustomEffect(blob) {
  const database = await openEffectDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('effects', 'readwrite')
    transaction.objectStore('effects').put(blob, 'custom')
    transaction.oncomplete = () => {
      database.close()
      resolve()
    }
    transaction.onerror = () => {
      database.close()
      reject(transaction.error)
    }
  })
}

async function loadCustomEffect() {
  const database = await openEffectDatabase()
  return new Promise((resolve, reject) => {
    const request = database.transaction('effects', 'readonly').objectStore('effects').get('custom')
    request.onsuccess = () => {
      database.close()
      resolve(request.result || null)
    }
    request.onerror = () => {
      database.close()
      reject(request.error)
    }
  })
}

async function deleteCustomEffect() {
  const database = await openEffectDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('effects', 'readwrite')
    transaction.objectStore('effects').delete('custom')
    transaction.oncomplete = () => {
      database.close()
      resolve()
    }
    transaction.onerror = () => {
      database.close()
      reject(transaction.error)
    }
  })
}

function BackgroundEffect({ type, customSrc, settings }) {
  if (type === 'none') return null

  if (type === 'custom') {
    return customSrc ? (
      <div className="ambient-effect-layer ambient-effect-custom" aria-hidden="true" style={{ opacity: settings.opacity / 100 }}>
        <img src={customSrc} alt="" style={{ maxWidth: `${settings.scale}vw`, maxHeight: `${settings.scale}vh` }} />
      </div>
    ) : null
  }

  return (
    <div className={`ambient-effect-layer ambient-effect-${type}`} aria-hidden="true">
      {Array.from({ length: settings.density }, (_, index) => (
        <span
          key={`${type}-${index}`}
          className="ambient-particle"
          style={{
            '--particle-x': `${(index * 47 + 13) % 100}%`,
            '--particle-y': `${(index * 29 + 7) % 90 + 5}%`,
            '--particle-delay': `${-((index * 7) % 24)}s`,
            '--particle-duration': `${settings.speed + ((index * 11) % 8)}s`,
            '--particle-size': `${Math.round(settings.size * (0.75 + ((index * 5) % 6) / 10))}px`,
            '--particle-drift': `${((index * 37) % 120) - 60}px`,
            '--particle-opacity': (settings.opacity / 100) * (0.65 + ((index * 17) % 5) / 10),
          }}
        >
          <svg viewBox="0 0 24 24" focusable="false">
            {type === 'sakura' && <path d="M12 12C9 10 5 10 5 6c0-2 2-3 4-2 2 1 2 5 3 8Zm0 0c-1-3 0-7 3-8 2-1 4 1 3 3-1 3-4 3-6 5Zm0 0c3-1 7 0 8 3 1 2-1 4-3 3-3-1-3-4-5-6Zm0 0c1 3 0 7-3 8-2 1-4-1-3-3 1-3 4-3 6-5Zm0 0c-3 1-7 0-8-3-1-2 1-4 3-3 3 1 3 4 5 6Z" />}
            {type === 'snow' && <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 2 3-2M9 20l3-2 3 2M4 10l3-1 1-3M20 14l-3 1-1 3M4 14l3 1 1 3M20 10l-3-1-1-3" />}
            {type === 'autumn' && <path d="M20 4C10 4 4 7 4 14c0 3 2 5 5 5 7 0 10-6 11-15ZM5 19l9-9M10 15l-1-4M14 11l4 1" />}
          </svg>
        </span>
      ))}
    </div>
  )
}

function getAccentContrast(color) {
  let channels
  const hslMatch = color.match(/^hsl\((\d+)\s+([\d.]+)%\s+([\d.]+)%\)$/)

  if (hslMatch) {
    const hue = Number(hslMatch[1]) % 360
    const saturation = Number(hslMatch[2]) / 100
    const lightness = Number(hslMatch[3]) / 100
    const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
    const second = chroma * (1 - Math.abs((hue / 60) % 2 - 1))
    const base = lightness - chroma / 2
    const rgb = hue < 60 ? [chroma, second, 0]
      : hue < 120 ? [second, chroma, 0]
        : hue < 180 ? [0, chroma, second]
          : hue < 240 ? [0, second, chroma]
            : hue < 300 ? [second, 0, chroma]
              : [chroma, 0, second]
    channels = rgb.map((channel) => channel + base)
  } else {
    channels = color.match(/[\da-f]{2}/gi).slice(-3).map((channel) => parseInt(channel, 16) / 255)
  }

  const luminance = channels
    .map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0)
  return (1.05 / (luminance + 0.05)) >= ((luminance + 0.05) / 0.05) ? '#ffffff' : '#172033'
}

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('fintrack_personalize') || '{}')
    return {
      color: colorOptions.some((option) => option.value === saved.color) ? saved.color : defaultPreferences.color,
      background: typeof saved.background === 'string' ? saved.background : '',
      effect: [...effectOptions.map((option) => option.id), 'custom'].includes(saved.effect) ? saved.effect : 'none',
      effectName: typeof saved.effectName === 'string' ? saved.effectName : '',
      effectSettings: sanitizeEffectSettings(saved.effectSettings)
    }
  } catch {
    return defaultPreferences
  }
}

export default function App() {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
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
  const [showPersonalize, setShowPersonalize] = useState(false)
  const [showAccountMenu, setShowAccountMenu] = useState(false)
  const [preferences, setPreferences] = useState(readPreferences)
  const [uploadError, setUploadError] = useState('')
  const [customEffectUrl, setCustomEffectUrl] = useState('')
  const [effectOptionsMenu, setEffectOptionsMenu] = useState(null)

  // State quản lý Dark/Light Mode đồng bộ với localStorage
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('fintrack_theme') === 'dark'
  })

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

  useEffect(() => {
    let active = true
    if (preferences.effectName) {
      loadCustomEffect()
        .then((blob) => {
          if (active && blob) setCustomEffectUrl(URL.createObjectURL(blob))
        })
        .catch(() => {
          if (active) setUploadError('Không thể tải hiệu ứng đã lưu. Bạn có thể tải tệp lên lại.')
        })
    }
    return () => {
      active = false
    }
  }, [])

  useEffect(() => () => {
    if (customEffectUrl) URL.revokeObjectURL(customEffectUrl)
  }, [customEffectUrl])

  useEffect(() => {
    if (!effectOptionsMenu) return undefined

    const dismissMenu = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setEffectOptionsMenu(null)
      if (event.type === 'pointerdown' && !event.target.closest('[data-effect-options]')) setEffectOptionsMenu(null)
    }
    document.addEventListener('pointerdown', dismissMenu)
    document.addEventListener('keydown', dismissMenu)
    return () => {
      document.removeEventListener('pointerdown', dismissMenu)
      document.removeEventListener('keydown', dismissMenu)
    }
  }, [effectOptionsMenu])

  useEffect(() => {
    if (!showPersonalize) setEffectOptionsMenu(null)
  }, [showPersonalize])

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

  useEffect(() => {
    if (!showPersonalize || effectOptionsMenu) return undefined

    const dismissPersonalize = (event) => {
      if (event.type === 'keydown' && event.key === 'Escape') setShowPersonalize(false)
      if (
        event.type === 'pointerdown' &&
        !event.target.closest('#personalize-panel') &&
        !event.target.closest('[data-effect-options]') &&
        !event.target.closest('[data-account-menu]')
      ) {
        setShowPersonalize(false)
      }
    }
    document.addEventListener('pointerdown', dismissPersonalize)
    document.addEventListener('keydown', dismissPersonalize)
    return () => {
      document.removeEventListener('pointerdown', dismissPersonalize)
      document.removeEventListener('keydown', dismissPersonalize)
    }
  }, [showPersonalize, effectOptionsMenu])

  useEffect(() => {
    const root = document.documentElement
    const isPersonalized = preferences.color !== defaultPreferences.color || Boolean(preferences.background) || preferences.effect !== 'none'
    root.dataset.personalized = String(isPersonalized)
    root.dataset.effect = preferences.effect
    root.style.setProperty('--color-sage', preferences.color)
    root.style.setProperty('--theme-accent', preferences.color)
    root.style.setProperty('--theme-accent-contrast', getAccentContrast(preferences.color))
    try {
      localStorage.setItem('fintrack_personalize', JSON.stringify(preferences))
    } catch {
      setUploadError('Không đủ dung lượng lưu giao diện trong trình duyệt.')
    }

    if (preferences.background) {
      const overlay = isDark ? 'rgba(11, 15, 25, 0.78)' : 'rgba(243, 245, 247, 0.78)'
      document.body.style.backgroundImage = `linear-gradient(${overlay}, ${overlay}), url("${preferences.background}")`
      document.body.style.backgroundSize = 'cover'
      document.body.style.backgroundPosition = 'center'
      document.body.style.backgroundAttachment = 'fixed'
    } else {
      document.body.style.backgroundImage = ''
      document.body.style.backgroundSize = ''
      document.body.style.backgroundPosition = ''
      document.body.style.backgroundAttachment = ''
    }
  }, [preferences, isDark])

  const handleBackgroundUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadError('')

    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setUploadError('Vui lòng chọn ảnh PNG, JPG, WEBP hoặc GIF.')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Ảnh gốc cần có dung lượng tối đa 15 MB.')
      return
    }

    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(3840 / bitmap.width, 2160 / bitmap.height, 1)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))

      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas không khả dụng')
      const encodeBackground = () => {
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        const webp = canvas.toDataURL('image/webp', 0.9)
        if (webp.startsWith('data:image/webp')) return webp
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL('image/jpeg', 0.88)
      }

      let background = encodeBackground()
      for (let attempt = 0; background.length > 2 * 1024 * 1024 && attempt < 8; attempt += 1) {
        canvas.width = Math.max(1, Math.round(canvas.width * 0.85))
        canvas.height = Math.max(1, Math.round(canvas.height * 0.85))
        background = encodeBackground()
      }
      bitmap.close()

      setPreferences((current) => ({ ...current, background }))
    } catch {
      setUploadError('Không thể xử lý ảnh này. Vui lòng chọn ảnh khác.')
    }
  }

  const handleEffectUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadError('')

    if (!['image/gif', 'image/png', 'image/webp', 'image/jpeg'].includes(file.type)) {
      setUploadError('Hiệu ứng hỗ trợ GIF, PNG, WEBP hoặc JPG.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Tệp hiệu ứng cần có dung lượng tối đa 10 MB.')
      return
    }

    try {
      const bitmap = await createImageBitmap(file)
      const pixelCount = bitmap.width * bitmap.height
      bitmap.close()
      if (pixelCount > 40000000) {
        setUploadError('Kích thước ảnh hiệu ứng tối đa là 40 megapixel.')
        return
      }

      await storeCustomEffect(file)
      const nextUrl = URL.createObjectURL(file)
      setCustomEffectUrl(nextUrl)
      setPreferences((current) => ({ ...current, effect: 'custom', effectName: file.name }))
    } catch {
      setUploadError('Không thể lưu hiệu ứng. Hãy thử tệp nhỏ hơn hoặc bật lưu trữ của trình duyệt.')
    }
  }

  const removeCustomEffect = async () => {
    try {
      await deleteCustomEffect()
    } catch {
      setUploadError('Không thể xóa tệp hiệu ứng đã lưu.')
      return
    }
    setCustomEffectUrl('')
    setPreferences((current) => ({ ...current, effect: 'none', effectName: '' }))
    setUploadError('')
  }

  const resetPersonalization = async () => {
    setPreferences(defaultPreferences)
    setCustomEffectUrl('')
    setUploadError('')
    try {
      await deleteCustomEffect()
    } catch {
      // Preferences still reset even if browser storage is unavailable.
    }
  }

  const openEffectOptions = (event, effectId) => {
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX || rect.left + rect.width / 2
    const y = event.clientY || rect.bottom
    setEffectOptionsMenu({
      id: effectId,
      x: Math.max(8, Math.min(x, window.innerWidth - 280)),
      y: Math.max(8, Math.min(y, window.innerHeight - 310))
    })
  }

  const updateEffectSetting = (effectId, key, value) => {
    setPreferences((current) => ({
      ...current,
      effectSettings: {
        ...current.effectSettings,
        [effectId]: { ...current.effectSettings[effectId], [key]: Number(value) }
      }
    }))
  }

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

  const activeOptionsEffect = effectOptionsMenu?.id === 'custom'
    ? { id: 'custom', name: preferences.effectName || 'Hiệu ứng của tôi' }
    : effectOptions.find((option) => option.id === effectOptionsMenu?.id)
  const activeOptionsSettings = activeOptionsEffect ? preferences.effectSettings[activeOptionsEffect.id] : null
  const activeOptionsControls = effectOptionsMenu?.id === 'custom'
    ? [
        { key: 'opacity', label: 'Độ mờ', min: 5, max: 40, unit: '%' },
        { key: 'scale', label: 'Kích thước tối đa', min: 35, max: 100, unit: '%' }
      ]
    : [
        { key: 'opacity', label: 'Độ mờ', min: 5, max: 50, unit: '%' },
        { key: 'size', label: 'Kích thước hạt', min: 8, max: 48, unit: ' px' },
        { key: 'density', label: 'Số lượng hạt', min: 6, max: 36, unit: '' },
        { key: 'speed', label: 'Thời gian một vòng', min: 8, max: 40, unit: ' giây' }
      ]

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
          <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-1 rounded-xl bg-mist/70 dark:bg-gray-800/70 p-1 text-sm font-semibold">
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

          {/* Cụm công cụ góc phải: Dark/Light + Menu Tài khoản (dùng cho cả Mobile & Desktop) */}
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

        {showPersonalize && (
          <aside
            id="personalize-panel"
            aria-label="Tùy chỉnh giao diện"
            className="fixed top-20 right-4 sm:right-6 z-50 max-h-[calc(100vh-6.5rem)] w-[min(340px,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-5 text-ink dark:text-gray-100 shadow-2xl animate-modalPop"
          >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-bold">Tùy chỉnh giao diện</h2>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Chọn màu chủ đạo và hình nền của bạn.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowPersonalize(false)}
              aria-label="Đóng tùy chỉnh giao diện"
              className="rounded-lg p-2 text-gray-400 hover:bg-mist dark:hover:bg-gray-800"
            >
              ✕
            </button>
          </div>

          <fieldset>
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Màu chủ đạo</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {colorOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPreferences((current) => ({ ...current, color: option.value }))}
                  aria-pressed={preferences.color === option.value}
                  aria-label={option.name}
                  title={option.name}
                  className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/30 shadow-sm transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage ${
                    preferences.color === option.value ? 'ring-2 ring-sage ring-offset-2 ring-offset-white dark:ring-offset-gray-900' : ''
                  }`}
                  style={{ backgroundColor: option.value }}
                >
                  {preferences.color === option.value && <span aria-hidden="true" className="text-sm font-black text-white drop-shadow">✓</span>}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-5 border-t border-gray-100 dark:border-gray-800 pt-4">
            <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Hiệu ứng nền</legend>
            <div className="grid grid-cols-2 gap-2">
              {[...effectOptions, ...(preferences.effectName ? [{ id: 'custom', name: 'Hiệu ứng của tôi', icon: '✨' }] : [])].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setPreferences((current) => ({ ...current, effect: option.id }))
                    setEffectOptionsMenu(null)
                  }}
                  onContextMenu={(event) => option.id !== 'none' && openEffectOptions(event, option.id)}
                  onKeyDown={(event) => {
                    if (option.id !== 'none' && ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu')) {
                      openEffectOptions(event, option.id)
                    }
                  }}
                  aria-pressed={preferences.effect === option.id}
                  title={option.id === 'none' ? option.name : `${option.name} · chuột phải để tùy chỉnh`}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                    preferences.effect === option.id
                      ? 'border-sage bg-sage/10 text-ink dark:text-gray-100'
                      : 'border-gray-200 dark:border-gray-700 hover:bg-mist dark:hover:bg-gray-800'
                  }`}
                >
                  <span className="text-base" aria-hidden="true">{option.icon}</span>
                  {option.name}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[10px] text-gray-400">Nhấp phải vào hiệu ứng để chỉnh riêng độ mờ, kích thước và chuyển động.</p>

            <div className="mt-3">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 px-3 py-2.5 text-xs font-semibold transition-colors hover:border-sage hover:bg-sage/5">
                <span aria-hidden="true">✨</span>
                {preferences.effect === 'custom' ? 'Thay hiệu ứng của bạn' : 'Tải hiệu ứng của bạn'}
                <input
                  type="file"
                  accept="image/gif,image/png,image/webp,image/jpeg"
                  onChange={handleEffectUpload}
                  className="sr-only"
                />
              </label>
              <p className="mt-1.5 text-[10px] leading-relaxed text-gray-400">
                GIF động hoặc PNG/WEBP trong suốt · tối đa 10 MB. Không phóng lớn ảnh nhỏ để tránh vỡ nét.
              </p>
              {preferences.effect === 'custom' && (
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-mist/70 dark:bg-gray-800/70 px-2.5 py-2">
                  <span className="min-w-0 truncate text-[11px] font-medium text-gray-500 dark:text-gray-300">
                    {preferences.effectName || 'Hiệu ứng tùy chỉnh'}
                  </span>
                  <button
                    type="button"
                    onClick={removeCustomEffect}
                    className="shrink-0 text-[11px] font-semibold text-alert hover:underline"
                  >
                    Gỡ
                  </button>
                </div>
              )}
            </div>
          </fieldset>

          <div className="mt-5 border-t border-gray-100 dark:border-gray-800 pt-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">Ảnh nền</div>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 px-3 py-3 text-sm font-semibold transition-colors hover:border-sage hover:bg-sage/5">
              <span aria-hidden="true">🖼️</span>
              {preferences.background ? 'Thay ảnh nền' : 'Tải ảnh lên'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleBackgroundUpload}
                className="sr-only"
              />
            </label>
            <p className="mt-2 text-[11px] text-gray-400">PNG, JPG, WEBP hoặc GIF · xử lý tối đa 3840 × 2160, giữ nguyên tỷ lệ · nên dùng ảnh gốc từ 1920 × 1080 · tối đa 15 MB</p>
            {preferences.background && (
              <div className="mt-3 flex items-center gap-3">
                <img src={preferences.background} alt="Xem trước ảnh nền" className="h-12 w-16 rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => setPreferences((current) => ({ ...current, background: '' }))}
                  className="text-xs font-semibold text-alert hover:underline"
                >
                  Gỡ ảnh nền
                </button>
              </div>
            )}
            {uploadError && <p role="alert" className="mt-2 text-xs font-medium text-alert">{uploadError}</p>}
          </div>

          <button
            type="button"
            onClick={resetPersonalization}
            className="mt-4 w-full rounded-xl bg-mist dark:bg-gray-800 py-2.5 text-xs font-bold text-gray-600 dark:text-gray-300 hover:opacity-80"
          >
            Khôi phục mặc định
          </button>
        </aside>
      )}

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
              <span className="text-lg leading-tight" aria-hidden="true">{item.icon}</span>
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
              <span className="text-lg leading-tight" aria-hidden="true">{item.icon}</span>
              <span className="mt-0.5 truncate">{item.shortLabel}</span>
            </NavLink>
          ))}
        </div>
      </nav>

      {open && <QuickAdd onClose={() => setOpen(false)} />}
      </div>
      {effectOptionsMenu && activeOptionsEffect && activeOptionsSettings && createPortal(
        <section
          data-effect-options
          role="dialog"
          aria-label={`Tùy chỉnh ${activeOptionsEffect.name}`}
          onContextMenu={(event) => event.preventDefault()}
          className="fixed z-[1000] w-[min(272px,calc(100vw-1rem))] rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 text-ink dark:text-gray-100 shadow-2xl"
          style={{ left: effectOptionsMenu.x, top: effectOptionsMenu.y }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="truncate text-sm font-bold">Tùy chỉnh {activeOptionsEffect.name}</h3>
            <button
              type="button"
              onClick={() => setEffectOptionsMenu(null)}
              aria-label="Đóng tùy chỉnh hiệu ứng"
              className="shrink-0 rounded-lg px-2 py-1 text-gray-400 hover:bg-mist dark:hover:bg-gray-800"
            >
              ✕
            </button>
          </div>
          <div className="space-y-3">
            {activeOptionsControls.map((control) => (
              <label key={control.key} className="block">
                <span className="mb-1 flex justify-between gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                  <span>{control.label}</span>
                  <output>{activeOptionsSettings[control.key]}{control.unit}</output>
                </span>
                <input
                  type="range"
                  min={control.min}
                  max={control.max}
                  step="1"
                  value={activeOptionsSettings[control.key]}
                  onChange={(event) => updateEffectSetting(effectOptionsMenu.id, control.key, event.target.value)}
                  aria-label={control.label}
                  className="w-full cursor-pointer accent-sage"
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPreferences((current) => ({
              ...current,
              effectSettings: { ...current.effectSettings, [effectOptionsMenu.id]: { ...defaultEffectSettings[effectOptionsMenu.id] } }
            }))}
            className="mt-3 w-full rounded-lg bg-mist dark:bg-gray-800 py-2 text-xs font-semibold text-gray-600 dark:text-gray-300 hover:opacity-80"
          >
            Đặt lại tùy chỉnh hiệu ứng
          </button>
        </section>,
        document.body
      )}
    </>
  )
}