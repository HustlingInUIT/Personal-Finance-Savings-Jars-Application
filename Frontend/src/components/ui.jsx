export const vnd = (n) => (Number(n) || 0).toLocaleString('vi-VN') + ' đ'

export const colorMap = {
  ok: 'bg-sage',
  warning: 'bg-amber',
  exceeded: 'bg-alert'
}

export const Bar = ({ pct, cls }) => (
  <div className="h-2 rounded-full bg-mist dark:bg-gray-800 overflow-hidden">
    <div
      className={`h-full rounded-full transition-all duration-500 ease-out ${cls}`}
      style={{ width: `${Math.min(Math.max(Number(pct) || 0, 0), 100)}%` }}
    />
  </div>
)

export const Card = ({ children, className = '', hover = false }) => (
  <div
    className={`bg-white dark:bg-gray-900 text-ink dark:text-gray-100 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 transition-all duration-200 ${
      hover ? 'hover:-translate-y-0.5 hover:shadow-md' : ''
    } ${className}`}
  >
    {children}
  </div>
)
