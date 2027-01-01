import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Clock,
  Gem,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap
} from 'lucide-react'
import { getCategories, getDashboard, getTransactions } from '../api'
import { localDateKey } from '../dateUtils'
import SpendingAnalytics from '../SpendingAnalytics'
import AnnualReport from '../components/AnnualReport'
import TrendChart from '../components/TrendChart'
import { Bar, Card, colorMap, vnd } from '../components/ui'

const signed = (n) => `${n < 0 ? '-' : ''}${vnd(Math.abs(n))}`

function previousMonthKey(todayStr) {
  const date = new Date(Number(todayStr.slice(0, 4)), Number(todayStr.slice(5, 7)) - 2, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function KpiCard({ label, Icon, iconBg, value, valueClass = '', children }) {
  return (
    <Card hover className="p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{label}</span>
        <span className={`icon-tile-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
        </span>
      </div>
      <div className={`mt-2 text-xl xl:text-2xl font-extrabold tabular-nums tracking-tight ${valueClass}`}>
        {value}
      </div>
      <div className="mt-1.5 text-[11px] text-gray-400">{children}</div>
    </Card>
  )
}

export default function DashboardPage() {
  const todayStr = localDateKey()
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })
  const { data: txs = [] } = useQuery({ queryKey: ['transactions'], queryFn: getTransactions })
  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })

  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats])

  const { monthExpense, prevMonthExpense } = useMemo(() => {
    const thisMonth = todayStr.slice(0, 7)
    const prevMonth = previousMonthKey(todayStr)
    let current = 0
    let previous = 0
    for (const tx of txs) {
      if (tx.type !== 'expense' || typeof tx.date !== 'string') continue
      const amount = Number(tx.amount) || 0
      const key = tx.date.slice(0, 7)
      if (key === thisMonth) current += amount
      else if (key === prevMonth) previous += amount
    }
    return { monthExpense: current, prevMonthExpense: previous }
  }, [txs, todayStr])

  if (!data) return <div className="p-8 text-center text-gray-400">Đang tải dữ liệu tài chính...</div>

  const { summary = {}, budgets = [], jars = [] } = data

  const availableBalance = Number(summary.monthlyIncome ?? summary.totalIncome ?? 0)
  const jarTotal = Number(summary.savingsJarTotal || 0)
  const totalMoney = Number(summary.totalMoney ?? availableBalance + jarTotal)

  const expenseDelta = monthExpense - prevMonthExpense
  const expenseDeltaPct = prevMonthExpense > 0 ? Math.round((expenseDelta / prevMonthExpense) * 100) : null

  const spotlightBudgets = [...budgets].sort((a, b) => (b.percent_used || 0) - (a.percent_used || 0)).slice(0, 4)
  const alertBudgetCount = budgets.filter(
    (b) => b.warning_level === 'exceeded' || b.warning_level === 'warning'
  ).length

  const spotlightJars = [...jars]
    .sort((a, b) => {
      const pctA = a.target_amount > 0 ? a.current_amount / a.target_amount : 0
      const pctB = b.target_amount > 0 ? b.current_amount / b.target_amount : 0
      const doneA = pctA >= 1 ? 1 : 0
      const doneB = pctB >= 1 ? 1 : 0
      if (doneA !== doneB) return doneA - doneB
      return pctB - pctA
    })
    .slice(0, 3)

  const recentTxs = txs.slice(0, 6)

  return (
    <div className="space-y-6">
      {/* Hàng 1: 4 thẻ KPI */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Tổng tiền"
          Icon={Gem}
          iconBg="bg-sky-500/12 text-sky-500"
          value={signed(totalMoney)}
          valueClass={totalMoney < 0 ? 'text-alert' : 'text-ink dark:text-gray-100'}
        >
          Số dư khả dụng + tất cả hũ tiết kiệm
        </KpiCard>

        <KpiCard
          label="Số dư khả dụng"
          Icon={Wallet}
          iconBg={availableBalance < 0 ? 'bg-alert/12 text-alert' : 'bg-sage/15 text-sage'}
          value={`${availableBalance >= 0 ? '+' : '-'}${vnd(Math.abs(availableBalance))}`}
          valueClass={availableBalance < 0 ? 'text-alert' : 'text-sage'}
        >
          <span className="flex items-center justify-between gap-2">
            <span>Thu − Chi − Đã bỏ hũ</span>
            <Link to="/budgets" className="font-bold text-sage hover:underline shrink-0">Điều chỉnh →</Link>
          </span>
        </KpiCard>

        <KpiCard
          label="Hũ tiết kiệm"
          Icon={PiggyBank}
          iconBg="bg-amber/15 text-amber"
          value={vnd(jarTotal)}
          valueClass="text-amber"
        >
          <span className="flex items-center justify-between gap-2">
            <span>{jars.length} hũ đang theo dõi</span>
            <Link to="/jars" className="font-bold text-sage hover:underline shrink-0">Nạp / Rút →</Link>
          </span>
        </KpiCard>

        <KpiCard
          label="Chi tháng này"
          Icon={TrendingDown}
          iconBg="bg-alert/12 text-alert"
          value={vnd(monthExpense)}
          valueClass="text-alert"
        >
          {prevMonthExpense === 0 && monthExpense === 0 ? (
            'Chưa có khoản chi nào'
          ) : expenseDelta === 0 ? (
            'Bằng tháng trước'
          ) : (
            <span className={`inline-flex items-center gap-1 font-semibold ${expenseDelta > 0 ? 'text-alert' : 'text-sage'}`}>
              {expenseDelta > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {vnd(Math.abs(expenseDelta))}
              {expenseDeltaPct !== null ? ` (${Math.abs(expenseDeltaPct)}%)` : ''} so với tháng trước
            </span>
          )}
        </KpiCard>
      </div>

      {/* Hàng 2: lưới 12 cột cân đối */}
      <div className="grid gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-8 min-w-0">
          <SpendingAnalytics />
        </div>

        <div className="space-y-6 xl:col-span-4 min-w-0">
          <Card>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-bold text-ink dark:text-gray-100 flex items-center gap-2 truncate">
                  <Zap className="h-4 w-4 text-sage shrink-0" strokeWidth={2.2} />
                  <span className="truncate">Ngân sách nổi bật</span>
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
              <div className="space-y-2.5">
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
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                      <span>{vnd(b.spent)} / {vnd(b.limit_amount)}</span>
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
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-bold text-ink dark:text-gray-100 flex items-center gap-2">
                <PiggyBank className="h-4 w-4 text-amber shrink-0" strokeWidth={2.2} />
                <span>Tiến độ hũ tiết kiệm</span>
              </h3>
              <Link to="/jars" className="shrink-0 text-xs font-bold text-sage hover:underline">
                Xem tất cả{jars.length > 0 ? ` (${jars.length})` : ''} →
              </Link>
            </div>

            {spotlightJars.length > 0 ? (
              <div className="space-y-2.5">
                {spotlightJars.map((j) => {
                  const pct = j.target_amount > 0 ? Math.round((j.current_amount / j.target_amount) * 100) : 0
                  return (
                    <div key={j.id} className="rounded-xl border border-gray-100 dark:border-gray-800 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm truncate">{j.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {j.allocation_percentage > 0 && (
                            <span
                              className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-mist dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-1.5 py-0.5 rounded-md"
                              title="Tỷ lệ tự động trích từ thu nhập"
                            >
                              <Zap className="h-2.5 w-2.5" /> {j.allocation_percentage}%
                            </span>
                          )}
                          <span className="text-xs font-bold text-sage tabular-nums">{pct}%</span>
                        </div>
                      </div>
                      <Bar pct={pct} cls="bg-sage" />
                      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                        <span><b className="text-ink dark:text-gray-200">{vnd(j.current_amount)}</b> / {vnd(j.target_amount)}</span>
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
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-bold text-ink dark:text-gray-100 flex items-center gap-2">
                <Clock className="h-4 w-4 text-sage shrink-0" strokeWidth={2.2} />
                <span>Giao dịch gần đây</span>
              </h3>
              <Link to="/transactions" className="shrink-0 text-xs font-bold text-sage hover:underline">
                Xem tất cả →
              </Link>
            </div>

            {recentTxs.length > 0 ? (
              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {recentTxs.map((t) => {
                  const c = catById.get(t.category_id)
                  const isIncome = t.type === 'income'
                  return (
                    <div key={t.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mist dark:bg-gray-800 text-lg">
                          {c?.icon || (isIncome ? '💰' : '💸')}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate text-sm font-bold text-ink">{t.note || c?.name || 'Giao dịch'}</span>
                            {t.date > todayStr && (
                              <span
                                className="shrink-0 rounded-full bg-amber/15 px-1.5 py-0.5 text-[10px] font-bold text-amber"
                                title="Ngày lớn hơn hôm nay nên chưa tính vào thống kê tháng hiện tại"
                              >
                                Tương lai
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[11px] text-gray-400">{t.date} · {c?.name || 'Khác'}</div>
                        </div>
                      </div>
                      <span className={`shrink-0 text-sm font-extrabold tabular-nums ${isIncome ? 'text-sage' : 'text-ink'}`}>
                        {isIncome ? '+' : '-'}{vnd(t.amount)}
                      </span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-gray-400">Chưa có giao dịch nào.</p>
            )}
          </Card>
        </div>
      </div>

      {/* Hàng 3: Biểu đồ Thu – Chi 6 tháng gần nhất rộng toàn hàng */}
      <TrendChart transactions={txs} todayStr={todayStr} months={6} />

      {/* Hàng 4: Báo cáo năm */}
      <AnnualReport transactions={txs} todayStr={todayStr} />
    </div>
  )
}
