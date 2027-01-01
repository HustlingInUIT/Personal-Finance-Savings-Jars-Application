import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getSmartSpendingSummary, smartSpendingSummaryQueryKey } from './api'
import { localDateKey } from './dateUtils'

const vnd = (n) => (n || 0).toLocaleString('vi-VN') + ' đ'

const SLICE_COLORS = [
  'var(--theme-accent, #4f8a74)',
  '#d99a1e',
  '#0ea5e9',
  '#6366f1',
  '#f43f5e',
  '#14b8a6',
  '#a855f7',
  '#f97316'
]

const SUMMARY_PERIODS = [
  { value: 'day', label: 'Ngày' },
  { value: 'week', label: 'Tuần' },
  { value: 'month', label: 'Tháng' },
  { value: 'year', label: 'Năm' }
]

function SpendingDonut({ categories, total, activeKey, onHover }) {
  const radius = 62
  const circumference = 2 * Math.PI * radius
  const positiveSlices = categories.filter((item) => item.amount > 0)

  let offset = 0
  const segments = total > 0
    ? positiveSlices.map((item) => {
        const fraction = item.amount / total
        const rawLength = fraction * circumference
        const gap = positiveSlices.length > 1 ? Math.min(2.2, rawLength * 0.25) : 0
        const dash = Math.max(0, rawLength - gap)
        const segment = {
          ...item,
          dash,
          gap: circumference - dash,
          offset
        }
        offset += rawLength
        return segment
      })
    : []

  const focused = categories.find((item) => item.key === activeKey && item.amount > 0) || null

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative h-48 w-48 shrink-0">
        <svg viewBox="0 0 160 160" className="donut-3d h-full w-full overflow-visible" role="img" aria-label="Biểu đồ cơ cấu chi tiêu">
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="18"
            className="text-mist dark:text-gray-800"
          />
          <g transform="rotate(-90 80 80)">
            {segments.map((segment) => {
              const isFocused = activeKey === segment.key
              const isDimmed = activeKey && !isFocused
              return (
                <circle
                  key={segment.key}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={isFocused ? 22 : 18}
                  strokeDasharray={`${segment.dash} ${segment.gap}`}
                  strokeDashoffset={-segment.offset}
                  onMouseEnter={() => onHover(segment.key)}
                  onMouseLeave={() => onHover(null)}
                  className="cursor-pointer transition-all duration-200"
                  style={{ opacity: isDimmed ? 0.35 : 1 }}
                />
              )
            })}
          </g>
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          {focused ? (
            <>
              <span className="text-xl leading-none" aria-hidden="true">{focused.icon}</span>
              <span className="mt-1 max-w-full truncate text-[11px] font-semibold text-gray-500 dark:text-gray-400">
                {focused.name}
              </span>
              <span className="mt-0.5 text-xs font-extrabold text-ink dark:text-gray-100">
                {vnd(focused.amount)}
              </span>
              <span className="text-[11px] font-bold" style={{ color: focused.color }}>
                {focused.share}%
              </span>
            </>
          ) : (
            <>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                Tổng chi
              </span>
              <span className="mt-1 text-sm font-extrabold text-ink dark:text-gray-100">
                {vnd(total)}
              </span>
              <span className="mt-0.5 text-[11px] text-gray-400">
                {positiveSlices.length} danh mục
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function SpendingAnalytics() {
  const [period, setPeriod] = useState('month')
  const [selectedDate, setSelectedDate] = useState(localDateKey)
  const [hoveredKey, setHoveredKey] = useState(null)
  const todayDate = localDateKey()

  const { data, isLoading, error } = useQuery({
    queryKey: smartSpendingSummaryQueryKey(period, selectedDate),
    queryFn: () => getSmartSpendingSummary({ period, selectedDate, todayDate })
  })

  const selectMonth = (monthValue) => {
    if (!monthValue) return
    const [year, month] = monthValue.split('-').map(Number)
    const preferredDay = Number(selectedDate.slice(8, 10))
    const lastDay = new Date(year, month, 0).getDate()
    const candidate = `${year}-${String(month).padStart(2, '0')}-${String(Math.min(preferredDay, lastDay)).padStart(2, '0')}`
    setSelectedDate(candidate > todayDate ? todayDate : candidate)
  }

  const selectYear = (yearValue) => {
    if (!yearValue) return
    const year = Number(yearValue)
    const month = Number(selectedDate.slice(5, 7))
    const preferredDay = Number(selectedDate.slice(8, 10))
    const lastDay = new Date(year, month, 0).getDate()
    const candidate = `${year}-${String(month).padStart(2, '0')}-${String(Math.min(preferredDay, lastDay)).padStart(2, '0')}`
    setSelectedDate(candidate > todayDate ? todayDate : candidate)
  }

  const selectDate = (dateValue) => {
    if (dateValue && dateValue <= todayDate) setSelectedDate(dateValue)
  }

  const changeClass = (change) =>
    change > 0 ? 'text-alert' : change < 0 ? 'text-sage' : 'text-gray-500 dark:text-gray-400'

  const changeLabel = (change, percent) => {
    if (change === 0) return 'Không đổi'
    const sign = change > 0 ? '+' : '−'
    const percentage = percent === null ? '' : ` (${Math.abs(percent)}%)`
    return `${sign}${vnd(Math.abs(change))}${percentage}`
  }

  let colorIdx = 0
  const coloredCategories = (data?.categories || []).map((category) => ({
    ...category,
    color: category.amount > 0 ? SLICE_COLORS[colorIdx++ % SLICE_COLORS.length] : '#9ca3af'
  }))

  return (
    <div className="card-3d bg-white dark:bg-gray-900 text-ink dark:text-gray-100 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 transition-colors">
      {/* Header & bộ lọc kỳ */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-ink dark:text-gray-100">
            <span aria-hidden="true">📊</span> Phân tích &amp; So sánh chi tiêu
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Kỳ này: <b className="font-semibold text-gray-700 dark:text-gray-300">{data?.currentRange.label || selectedDate}</b>
            {' · '}So với: {data?.previousRange.label || 'kỳ liền trước'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 rounded-xl bg-mist p-1 dark:bg-gray-800" aria-label="Chọn khoảng thời gian">
            {SUMMARY_PERIODS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={period === option.value}
                onClick={() => setPeriod(option.value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  period === option.value
                    ? 'bg-white text-ink shadow-sm dark:bg-gray-900 dark:text-gray-100'
                    : 'text-gray-500 hover:text-ink dark:text-gray-400 dark:hover:text-white'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {period === 'day' || period === 'week' ? (
              <>
                <label className="sr-only" htmlFor="smart-summary-date">Chọn ngày</label>
                <input
                  id="smart-summary-date"
                  type="date"
                  value={selectedDate}
                  max={todayDate}
                  onChange={(event) => selectDate(event.target.value)}
                  aria-label={period === 'day' ? 'Chọn ngày cần xem' : 'Chọn ngày trong tuần cần xem'}
                  className="rounded-lg border border-gray-200 bg-mist px-3 py-1.5 text-xs font-semibold text-ink dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                />
              </>
            ) : period === 'month' ? (
              <>
                <label className="sr-only" htmlFor="smart-summary-month">Chọn tháng</label>
                <input
                  id="smart-summary-month"
                  type="month"
                  value={selectedDate.slice(0, 7)}
                  max={todayDate.slice(0, 7)}
                  onChange={(event) => selectMonth(event.target.value)}
                  aria-label="Chọn tháng cần xem"
                  className="rounded-lg border border-gray-200 bg-mist px-3 py-1.5 text-xs font-semibold text-ink dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                />
              </>
            ) : (
              <>
                <label className="sr-only" htmlFor="smart-summary-year">Chọn năm</label>
                <input
                  id="smart-summary-year"
                  type="number"
                  inputMode="numeric"
                  min="1900"
                  max={todayDate.slice(0, 4)}
                  value={selectedDate.slice(0, 4)}
                  onChange={(event) => selectYear(event.target.value)}
                  aria-label="Chọn năm cần xem"
                  className="w-24 rounded-lg border border-gray-200 bg-mist px-3 py-1.5 text-xs font-semibold text-ink dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                />
              </>
            )}
            {selectedDate !== todayDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayDate)}
                className="rounded-lg bg-sage/10 px-2.5 py-1.5 text-xs font-bold text-sage hover:bg-sage/20 transition-colors"
              >
                Hiện tại
              </button>
            )}
          </div>
        </div>
      </div>

      {period === 'day' && selectedDate === todayDate && (
        <p className="mt-3 rounded-xl bg-amber/10 px-3 py-2 text-xs text-gray-600 dark:text-gray-300">
          So sánh tổng chi cả ngày; giao dịch hiện chưa lưu giờ nên chưa thể so cùng thời điểm trong ngày.
        </p>
      )}

      {isLoading ? (
        <p className="mt-6 py-6 text-center text-sm text-gray-500 dark:text-gray-400" role="status">
          Đang tổng hợp chi tiêu…
        </p>
      ) : error ? (
        <p className="mt-5 text-sm font-medium text-alert" role="alert">
          Không thể tải phân tích chi tiêu. Vui lòng thử lại.
        </p>
      ) : data ? (
        <>
          {/* 3 chỉ số so sánh nhanh */}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-mist/70 p-3.5 dark:bg-gray-800/70">
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">Chi tiêu kỳ này</div>
              <div className="mt-1 text-base font-extrabold text-ink dark:text-gray-100">{vnd(data.currentTotal)}</div>
              <div className="mt-0.5 text-[11px] text-gray-400">{data.currentRange.label}</div>
            </div>
            <div className="rounded-xl bg-mist/70 p-3.5 dark:bg-gray-800/70">
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">Kỳ liền trước</div>
              <div className="mt-1 text-base font-extrabold text-ink dark:text-gray-100">{vnd(data.previousTotal)}</div>
              <div className="mt-0.5 text-[11px] text-gray-400">{data.previousRange.label}</div>
            </div>
            <div className="rounded-xl bg-mist/70 p-3.5 dark:bg-gray-800/70">
              <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">Biến động</div>
              <div className={`mt-1 text-base font-extrabold ${changeClass(data.change)}`}>
                {changeLabel(data.change, data.changePercent)}
              </div>
              <div className="mt-0.5 text-[11px] text-gray-400">
                {data.change > 0 ? 'Tăng so với kỳ trước' : data.change < 0 ? 'Tiết kiệm hơn kỳ trước' : 'Giữ nguyên mức chi'}
              </div>
            </div>
          </div>

          {/* Nhận xét thông minh */}
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-sage/20 bg-sage/5 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-ink dark:text-gray-100">
            <span aria-hidden="true" className="shrink-0">💡</span>
            <span>{data.insight}</span>
          </div>

          {/* Biểu đồ vòng Donut + Danh sách cơ cấu danh mục */}
          {coloredCategories.length > 0 ? (
            <div className="mt-5 grid items-center gap-6 md:grid-cols-[200px_1fr]">
              <SpendingDonut
                categories={coloredCategories}
                total={data.currentTotal}
                activeKey={hoveredKey}
                onHover={setHoveredKey}
              />

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-gray-400">
                  <span>Cơ cấu theo danh mục</span>
                  <span>So với kỳ trước</span>
                </div>

                {coloredCategories.map((category) => {
                  const isLargestUp = data.largestIncrease?.key === category.key
                  const isLargestDown = data.largestDecrease?.key === category.key
                  const isHovered = hoveredKey === category.key

                  return (
                    <div
                      key={category.key}
                      onMouseEnter={() => setHoveredKey(category.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                      className={`rounded-xl border p-3 transition-all ${
                        isHovered
                          ? 'border-sage/50 bg-mist/60 dark:border-gray-600 dark:bg-gray-800/70'
                          : 'border-gray-100 dark:border-gray-800'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: category.color }}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-bold text-ink dark:text-gray-100">
                            <span className="mr-1" aria-hidden="true">{category.icon}</span>
                            {category.name}
                          </span>
                          {category.status === 'new' && (
                            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                              Mới
                            </span>
                          )}
                          {category.status === 'stopped' && (
                            <span className="rounded-full bg-mist px-2 py-0.5 text-[10px] font-bold text-gray-500 dark:bg-gray-800 dark:text-gray-300">
                              0 đ kỳ này
                            </span>
                          )}
                          {isLargestUp && (
                            <span className="rounded-full bg-alert/10 px-2 py-0.5 text-[10px] font-bold text-alert">
                              ↑ Tăng mạnh nhất
                            </span>
                          )}
                          {isLargestDown && (
                            <span className="rounded-full bg-sage/10 px-2 py-0.5 text-[10px] font-bold text-sage">
                              ↓ Giảm nhiều nhất
                            </span>
                          )}
                        </div>

                        <span className={`shrink-0 text-xs font-bold ${changeClass(category.change)}`}>
                          {changeLabel(category.change, category.changePercent)}
                        </span>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                        <span>
                          <b className="font-semibold text-ink dark:text-gray-200">{vnd(category.amount)}</b>
                          {' · '}Kỳ trước {vnd(category.previousAmount)}
                        </span>
                        <span className="font-bold text-gray-600 dark:text-gray-300">{category.share}%</span>
                      </div>

                      <div
                        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-mist dark:bg-gray-800"
                        aria-label={`Tỷ trọng chi tiêu ${category.share}%`}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(category.share, 100)}%`,
                            backgroundColor: category.color
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="mt-5 py-4 text-center text-sm text-gray-400">
              Chưa có khoản chi nào phát sinh trong kỳ này và kỳ so sánh.
            </p>
          )}
        </>
      ) : null}
    </div>
  )
}
