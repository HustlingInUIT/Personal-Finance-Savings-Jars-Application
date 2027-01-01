import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { Card, vnd } from './ui'

const compact = (n) => {
  const v = Math.abs(Number(n) || 0)
  if (v >= 1e9) return `${(v / 1e9).toFixed(1).replace(/\.0$/, '')} tỷ`
  if (v >= 1e6) return `${(v / 1e6).toFixed(1).replace(/\.0$/, '')} tr`
  if (v >= 1e3) return `${Math.round(v / 1e3)}k`
  return String(v)
}

function lastMonths(count, todayStr) {
  const year = Number(todayStr.slice(0, 4))
  const month = Number(todayStr.slice(5, 7))
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(year, month - 1 - (count - 1 - index), 1)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    return { key, label: `T${date.getMonth() + 1}`, income: 0, expense: 0 }
  })
}

export default function TrendChart({ transactions = [], todayStr, months = 6 }) {
  const data = useMemo(() => {
    const buckets = lastMonths(months, todayStr)
    const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]))
    for (const tx of transactions) {
      if (typeof tx.date !== 'string') continue
      const bucket = byKey.get(tx.date.slice(0, 7))
      if (!bucket) continue
      const amount = Number(tx.amount) || 0
      if (tx.type === 'income') bucket.income += amount
      else if (tx.type === 'expense') bucket.expense += amount
    }
    return buckets
  }, [transactions, todayStr, months])

  const max = Math.max(1, ...data.flatMap((bucket) => [bucket.income, bucket.expense]))
  const mid = max / 2
  const totalIncome = data.reduce((sum, bucket) => sum + bucket.income, 0)
  const totalExpense = data.reduce((sum, bucket) => sum + bucket.expense, 0)
  const hasData = totalIncome > 0 || totalExpense > 0
  const currentKey = todayStr.slice(0, 7)

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-ink dark:text-gray-100">
            <BarChart3 className="h-4 w-4 text-sage shrink-0" strokeWidth={2.2} />
            <span>Thu – Chi {months} tháng gần nhất</span>
          </h3>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
            Thu <b className="text-sage">{vnd(totalIncome)}</b> · Chi <b className="text-alert">{vnd(totalExpense)}</b>
            {hasData && (
              <span className="ml-2 text-gray-400">· Chênh lệch {totalIncome - totalExpense >= 0 ? '+' : '-'}{vnd(Math.abs(totalIncome - totalExpense))}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold text-gray-500 dark:text-gray-400">
          <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-sage" /> Thu</span>
          <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-sm bg-alert" /> Chi</span>
        </div>
      </div>

      {hasData ? (
        <div className="mt-5 flex gap-2.5">
          {/* Cột mốc tham chiếu bên trái */}
          <div className="flex h-44 flex-col justify-between py-0.5 text-right text-[10px] font-semibold text-gray-400 tabular-nums shrink-0 w-10">
            <span>{compact(max)}</span>
            <span>{compact(mid)}</span>
            <span>0</span>
          </div>

          {/* Vùng vẽ cột kèm đường kẻ ngang tham chiếu */}
          <div className="relative flex-1 min-w-0">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-44 flex flex-col justify-between" aria-hidden="true">
              <div className="border-t border-dashed border-gray-200 dark:border-gray-700/80" />
              <div className="border-t border-dashed border-gray-200 dark:border-gray-700/80" />
              <div className="border-t border-gray-200 dark:border-gray-700" />
            </div>

            <div
              className="relative grid gap-2"
              style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}
            >
              {data.map((bucket) => {
                const isCurrent = bucket.key === currentKey
                const isEmpty = bucket.income === 0 && bucket.expense === 0
                return (
                  <div key={bucket.key} className="flex min-w-0 flex-col">
                    <div className="flex h-44 items-end justify-center gap-1 sm:gap-1.5 px-1">
                      <div
                        className="flex h-full w-1/2 max-w-8 flex-col justify-end"
                        title={`${bucket.label}: Thu ${vnd(bucket.income)}`}
                      >
                        {bucket.income > 0 ? (
                          <>
                            <span className="mb-0.5 truncate text-center text-[10px] font-bold text-sage">{compact(bucket.income)}</span>
                            <div
                              className="chart-bar-3d w-full rounded-t-md bg-sage transition-all duration-300"
                              style={{ height: `${Math.max((bucket.income / max) * 84, 3)}%` }}
                            />
                          </>
                        ) : (
                          <div className="h-[2px] w-full rounded-full bg-gray-200/70 dark:bg-gray-700/70" />
                        )}
                      </div>
                      <div
                        className="flex h-full w-1/2 max-w-8 flex-col justify-end"
                        title={`${bucket.label}: Chi ${vnd(bucket.expense)}`}
                      >
                        {bucket.expense > 0 ? (
                          <>
                            <span className="mb-0.5 truncate text-center text-[10px] font-bold text-alert">{compact(bucket.expense)}</span>
                            <div
                              className="chart-bar-3d w-full rounded-t-md bg-alert transition-all duration-300"
                              style={{ height: `${Math.max((bucket.expense / max) * 84, 3)}%` }}
                            />
                          </>
                        ) : (
                          <div className="h-[2px] w-full rounded-full bg-gray-200/70 dark:bg-gray-700/70" />
                        )}
                      </div>
                    </div>
                    <div
                      className={`mt-2 text-center text-[11px] font-bold ${
                        isCurrent ? 'text-sage' : isEmpty ? 'text-gray-400/70' : 'text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {bucket.label}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-6 py-10 text-center text-sm text-gray-400">
          Chưa có dữ liệu thu chi trong {months} tháng gần đây.
        </p>
      )}
    </Card>
  )
}
