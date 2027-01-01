import { useRef } from 'react'

export const vnd = (n) => (Number(n) || 0).toLocaleString('vi-VN') + ' đ'

export const colorMap = {
  ok: 'bg-sage',
  warning: 'bg-amber',
  exceeded: 'bg-alert'
}

export const Bar = ({ pct, cls }) => (
  <div className="bar-track-3d h-2 rounded-full bg-mist dark:bg-gray-800 overflow-hidden">
    <div
      className={`bar-fill-3d h-full rounded-full transition-all duration-500 ease-out ${cls}`}
      style={{ width: `${Math.min(Math.max(Number(pct) || 0, 0), 100)}%` }}
    />
  </div>
)

export const Card = ({ children, className = '', hover = false, tilt = false }) => {
  const ref = useRef(null)
  const interactive3d = hover || tilt

  const handlePointerMove = (event) => {
    if (!interactive3d || event.pointerType === 'touch') return
    if (typeof document !== 'undefined' && document.documentElement.dataset.ui3d === 'false') return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    const px = (event.clientX - rect.left) / rect.width
    const py = (event.clientY - rect.top) / rect.height
    const rotateY = ((px - 0.5) * 7).toFixed(2)
    const rotateX = ((0.5 - py) * 7).toFixed(2)

    el.style.transform = `perspective(950px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-3px)`
    el.style.setProperty('--gx', `${Math.round(px * 100)}%`)
    el.style.setProperty('--gy', `${Math.round(py * 100)}%`)
    el.style.setProperty('--glare-opacity', '1')
  }

  const handlePointerLeave = () => {
    if (!interactive3d) return
    const el = ref.current
    if (!el) return
    el.style.transform = ''
    el.style.setProperty('--glare-opacity', '0')
  }

  return (
    <div
      ref={ref}
      onPointerMove={interactive3d ? handlePointerMove : undefined}
      onPointerLeave={interactive3d ? handlePointerLeave : undefined}
      className={`card-3d bg-white dark:bg-gray-900 text-ink dark:text-gray-100 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 transition-all duration-200 ${
        interactive3d ? 'card-3d-tilt hover:-translate-y-0.5 hover:shadow-md' : ''
      } ${className}`}
    >
      {interactive3d && <span aria-hidden="true" className="card-3d-glare" />}
      {children}
    </div>
  )
}
