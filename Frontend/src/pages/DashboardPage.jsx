import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { getDashboard } from '../api'
import SpendingAnalytics from '../SpendingAnalytics'
import { Bar, Card, colorMap, vnd } from '../components/ui'

export default function DashboardPage() {
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })

  if (!data) return <div className="p-8 text-center text-gray-400">Đang tải dữ liệu tài chính...</div>

  const { summary = {}, budgets = [], jars = [] } = data

  const sortedBudgets = [...budgets].sort((a, b) => (b.percent_used || 0) - (a.percent_used || 0))
  const spotlightBudgets = sortedBudgets.slice(0, 3)
  const alertBudgetCount = budgets.filter(
    (b) => b.warning_level === 'exceeded' || b.warning_level === 'warning'
  ).length

  const sortedJars = [...jars].sort((a, b) => {
    const pctA = a.target_amount > 0 ? a.current_amount / a.target_amount : 0
    const pctB = b.target_amount > 0 ? b.current_amount / b.target_amount : 0
    const doneA = pctA >= 1 ? 1 : 0
    const doneB = pctB >= 1 ? 1 : 0
    if (doneA !== doneB) return doneA - doneB
    return pctB - pctA
  })
  const spotlightJars = sortedJars.slice(0, 3)

  const availableBalance = Number(summary.monthlyIncome ?? summary.totalIncome ?? 0)
  const totalMoney = Number(
    summary.totalMoney ?? availableBalance + Number(summary.savingsJarTotal || 0)
  )

  return (
    <div className="space-y-6">
      {/* 1. Ba thẻ chỉ số tổng quan */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">Tổng tiền</span>
            <span className="text-base" aria-hidden="true">💎</span>
          </div>
          <div
            className={`text-lg sm:text-xl font-extrabold mt-1.5 ${
              totalMoney < 0 ? 'text-alert' : 'text-ink dark:text-gray-100'
            }`}
          >
            {totalMoney < 0 ? `-${vnd(Math.abs(totalMoney))}` : vnd(totalMoney)}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Số dư khả dụng + tất cả hũ tiết kiệm</div>
        </Card>

        <Card className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">Số dư khả dụng</span>
            <span className="text-base" aria-hidden="true">💰</span>
          </div>
          <div
            className={`text-lg sm:text-xl font-extrabold mt-1.5 ${
              availableBalance < 0 ? 'text-alert' : 'text-sage'
            }`}
          >
            {availableBalance >= 0 ? '+' : '-'}
            {vnd(Math.abs(availableBalance))}
          </div>
          <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1">
            <span>Thu − Chi − Đã bỏ hũ</span>
            <Link to="/budgets" className="font-semibold text-sage hover:underline">
              Điều chỉnh →
            </Link>
          </div>
        </Card>

        <Card className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">Hũ tiết kiệm</span>
            <span className="text-base" aria-hidden="true">🏺</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-amber mt-1.5">
            {vnd(summary.savingsJarTotal || 0)}
          </div>
          <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1">
            <span>{jars.length} hũ đang theo dõi</span>
            <Link to="/jars" className="font-semibold text-sage hover:underline">
              Nạp / Rút →
            </Link>
          </div>
        </Card>
      </div>

      {/* 2. Khối Phân tích & So sánh chi tiêu hợp nhất (kèm biểu đồ Donut) */}
      <SpendingAnalytics />

      {/* 3. Hai khối tóm tắt nổi bật: Ngân sách & Hũ tiết kiệm */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-bold text-ink dark:text-gray-100 flex items-center gap-1.5 truncate">
                  <span aria-hidden="true">⚡</span> Ngân sách nổi bật
                </h3>
                {budgets.length > 0 && (
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      alertBudgetCount > 0 ? 'bg-alert/10 text-alert' : 'bg-sage/10 text-sage'
                    }`}
                  >
                    {alertBudgetCount > 0 ? `${alertBudgetCount} cần chú ý` : 'Ổn định'}
                  </span>
                )}
              </div>
              <Link to="/budgets" className="shrink-0 text-xs font-bold text-sage hover:underline">
                Xem tất cả{budgets.length > 0 ? ` (${budgets.length})` : ''} →
              </Link>
            </div>

            {spotlightBudgets.length > 0 ? (
              <div className="space-y-3">
                {spotlightBudgets.map((b) => (
                  <div
                    key={b.id ?? `${b.category_id}-${b.period_type}`}
                    className="rounded-xl border border-gray-100 dark:border-gray-800 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm flex items-center gap-1.5 truncate">
                        <span>{b.category?.icon || '📌'}</span> {b.category?.name || 'Khác'}
                      </span>
                      <span
                        className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          b.period_type === 'daily'
                            ? 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400'
                            : 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400'
                        }`}
                      >
                        {b.period_type === 'daily' ? 'Ngày' : 'Tháng'}
                      </span>
                    </div>
                    <Bar pct={b.percent_used} cls={colorMap[b.warning_level]} />
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                      <span>
                        {vnd(b.spent)} / {vnd(b.limit_amount)}
                      </span>
                      {b.is_exceeded ? (
                        <span className="font-bold text-alert">Vượt {vnd(b.spent - b.limit_amount)}</span>
                      ) : (
                        <span className="font-bold text-gray-600 dark:text-gray-300">{b.percent_used}%</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-mist/60 dark:bg-gray-800/50 p-5 text-center space-y-2">
                <p className="text-xs text-gray-500 dark:text-gray-400">Bạn chưa đặt hạn mức chi tiêu nào.</p>
                <Link to="/budgets" className="inline-block text-xs font-bold text-sage hover:underline">
                  + Thiết lập hạn mức đầu tiên
                </Link>
              </div>
            )}
          </div>

          {budgets.length > spotlightBudgets.length && (
            <p className="mt-3 text-[11px] text-gray-400 text-right">
              Còn {budgets.length - spotlightBudgets.length} hạn mức khác ở tab Ngân sách
            </p>
          )}
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-bold text-ink dark:text-gray-100 flex items-center gap-1.5">
                <span aria-hidden="true">🏺</span> Tiến độ hũ tiết kiệm
              </h3>
              <Link to="/jars" className="shrink-0 text-xs font-bold text-sage hover:underline">
                Xem tất cả{jars.length > 0 ? ` (${jars.length})` : ''} →
              </Link>
            </div>

            {spotlightJars.length > 0 ? (
              <div className="space-y-3">
                {spotlightJars.map((j) => {
                  const pct = j.target_amount > 0 ? Math.round((j.current_amount / j.target_amount) * 100) : 0
                  return (
                    <div key={j.id} className="rounded-xl border border-gray-100 dark:border-gray-800 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm truncate">{j.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {j.allocation_percentage > 0 && (
                            <span
                              className="text-[10px] font-bold bg-mist dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-1.5 py-0.5 rounded-md"
                              title="Tỷ lệ tự động trích từ thu nhập"
                            >
                              ⚡ {j.allocation_percentage}%
                            </span>
                          )}
                          <span className="text-xs font-bold text-sage">{pct}%</span>
                        </div>
                      </div>
                      <Bar pct={pct} cls="bg-sage" />
                      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                        <span>
                          <b className="text-ink dark:text-gray-200">{vnd(j.current_amount)}</b> /{' '}
                          {vnd(j.target_amount)}
                        </span>
                        {j.deadline && <span className="text-[11px]">Hạn {j.deadline}</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="rounded-xl bg-mist/60 dark:bg-gray-800/50 p-5 text-center space-y-2">
                <p className="text-xs text-gray-500 dark:text-gray-400">Chưa có mục tiêu tích lũy nào được tạo.</p>
                <Link to="/jars" className="inline-block text-xs font-bold text-sage hover:underline">
                  + Tạo hũ tiết kiệm đầu tiên
                </Link>
              </div>
            )}
          </div>

          {jars.length > spotlightJars.length && (
            <p className="mt-3 text-[11px] text-gray-400 text-right">
              Còn {jars.length - spotlightJars.length} hũ khác ở tab Hũ tiết kiệm
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}
