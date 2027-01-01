import { useMemo, useState } from 'react'
import { Award, CalendarRange, Flame, PiggyBank, TrendingDown, TrendingUp } from 'lucide-react'
import { Card, vnd } from './ui'

export default function AnnualReport({ transactions = [], todayStr = '' }) {
  const defaultYear = Number((todayStr || '').slice(0, 4)) || new Date().getFullYear()
  const years = useMemo(() => {
    const set = new Set([defaultYear])
    for (const tx of transactions) {
      if (typeof tx.date === 'string' && tx.date.length >= 4) {
        const y = Number(tx.date.slice(0, 4))
        if (y >= 2000 && y <= 2100) set.add(y)
      }
    }
    return [...set].sort((a, b) => b - a)
  }, [transactions, defaultYear])

  const [selectedYear, setSelectedYear] = useState(defaultYear)
  const activeYear = years.includes(selectedYear) ? selectedYear : years[0]

  const report = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, idx) => ({
      month: idx + 1,
      income: 0,
      expense: 0,
      net: 0
    }))

    for (const tx of transactions) {
      if (typeof tx.date !== 'string' || tx.date.length < 7) continue
      const y = Number(tx.date.slice(0, 4))
      const m = Number(tx.date.slice(5, 7))
      if (y !== activeYear || m < 1 || m > 12) continue
      const amt = Number(tx.amount) || 0
      if (tx.type === 'income') months[m - 1].income += amt
      else months[m - 1].expense += amt
    }

    let totalIncome = 0
    let totalExpense = 0
    let topSpendMonth = null
    let bestSaveMonth = null
    let maxBar = 0

    for (const entry of months) {
      entry.net = entry.income - entry.expense
      totalIncome += entry.income
      totalExpense += entry.expense
      maxBar = Math.max(maxBar, entry.income, entry.expense)
      if (entry.expense > 0 && (!topSpendMonth || entry.expense > topSpendMonth.expense)) {
        topSpendMonth = entry
      }
      if ((entry.income > 0 || entry.expense > 0) && (!bestSaveMonth || entry.net > bestSaveMonth.net)) {
        bestSaveMonth = entry
      }
    }

    const netSavings = totalIncome - totalExpense
    const savingsRate = totalIncome > 0 ? Math.round((netSavings / totalIncome) * 100) : null

    return {
      months,
      totalIncome,
      totalExpense,
      netSavings,
      savingsRate,
      topSpendMonth,
      bestSaveMonth,
      maxBar
    }
  }, [transactions, activeYear])

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="icon-tile-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage/12 text-sage">
            <CalendarRange className="h-4.5 w-4.5" strokeWidth={2.2} />
          </span>
          <div>
            <h3 className="font-bold text-ink dark:text-gray-100">Báo cáo năm {activeYear}</h3>
            <p className="text-xs text-gray-400">Tổng hợp thu nhập, chi tiêu và tỷ lệ tiết kiệm theo năm</p>
          </div>
        </div>

        <select
          aria-label="Chọn năm báo cáo"
          value={activeYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="rounded-xl border border-gray-200 dark:border-gray-700 bg-mist/60 dark:bg-gray-800 px-3 py-1.5 text-xs font-bold text-ink outline-none focus:border-sage cursor-pointer"
        >
          {years.map((y) => (
            <option key={y} value={y}>Năm {y}</option>
          ))}
        </select>
      </div>

      {/* 4 chỉ số tổng quan năm */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl bg-mist/50 dark:bg-gray-800/50 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-gray-400">
            <TrendingUp className="h-3.5 w-3.5 text-sage" /> Tổng thu năm
          </div>
          <div className="mt-1.5 text-base sm:text-lg font-extrabold text-sage tabular-nums">
            +{vnd(report.totalIncome)}
          </div>
        </div>

        <div className="rounded-xl bg-mist/50 dark:bg-gray-800/50 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-gray-400">
            <TrendingDown className="h-3.5 w-3.5 text-alert" /> Tổng chi năm
          </div>
          <div className="mt-1.5 text-base sm:text-lg font-extrabold text-alert tabular-nums">
            -{vnd(report.totalExpense)}
          </div>
        </div>

        <div className="rounded-xl bg-mist/50 dark:bg-gray-800/50 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-gray-400">
            <PiggyBank className="h-3.5 w-3.5 text-amber" /> Tiết kiệm ròng
          </div>
          <div className={`mt-1.5 text-base sm:text-lg font-extrabold tabular-nums ${report.netSavings >= 0 ? 'text-sage' : 'text-alert'}`}>
            {report.netSavings >= 0 ? '+' : '-'}{vnd(Math.abs(report.netSavings))}
          </div>
        </div>

        <div className="rounded-xl bg-mist/50 dark:bg-gray-800/50 p-3.5">
          <div className="text-[11px] font-bold uppercase text-gray-400">Tỷ lệ tiết kiệm</div>
          <div className={`mt-1.5 text-base sm:text-lg font-extrabold tabular-nums ${
            report.savingsRate === null ? 'text-gray-400' : report.savingsRate >= 0 ? 'text-sage' : 'text-alert'
          }`}>
            {report.savingsRate === null ? '—' : `${report.savingsRate}%`}
          </div>
        </div>
      </div>

      {/* Điểm nổi bật năm */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-3 rounded-xl border border-gray-100 dark:border-gray-800 px-4 py-3">
          <span className="icon-tile-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-alert/12 text-alert">
            <Flame className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase text-gray-400">Tháng chi nhiều nhất</div>
            <div className="text-sm font-extrabold text-ink truncate">
              {report.topSpendMonth
                ? `Tháng ${report.topSpendMonth.month} · ${vnd(report.topSpendMonth.expense)}`
                : 'Chưa có dữ liệu chi tiêu'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-gray-100 dark:border-gray-800 px-4 py-3">
          <span className="icon-tile-3d flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage/12 text-sage">
            <Award className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase text-gray-400">Tháng tiết kiệm tốt nhất</div>
            <div className="text-sm font-extrabold text-ink truncate">
              {report.bestSaveMonth
                ? `Tháng ${report.bestSaveMonth.month} · ${report.bestSaveMonth.net >= 0 ? '+' : '-'}${vnd(Math.abs(report.bestSaveMonth.net))}`
                : 'Chưa có dữ liệu'}
            </div>
          </div>
        </div>
      </div>

      {/* Biểu đồ mini 12 tháng */}
      <div className="pt-1">
        <div className="grid grid-cols-12 gap-1.5 sm:gap-2 items-end h-28">
          {report.months.map((m) => {
            const incPct = report.maxBar > 0 ? Math.max(m.income > 0 ? 6 : 0, Math.round((m.income / report.maxBar) * 100)) : 0
            const expPct = report.maxBar > 0 ? Math.max(m.expense > 0 ? 6 : 0, Math.round((m.expense / report.maxBar) * 100)) : 0
            return (
              <div
                key={m.month}
                title={`T${m.month}/${activeYear}: Thu ${vnd(m.income)} · Chi ${vnd(m.expense)}`}
                className="flex flex-col items-center gap-1 h-full justify-end"
              >
                <div className="flex items-end justify-center gap-0.5 sm:gap-1 w-full h-20">
                  <div
                    className="chart-bar-3d w-1.5 sm:w-2.5 rounded-t bg-sage/85 transition-all duration-300"
                    style={{ height: `${incPct}%` }}
                  />
                  <div
                    className="chart-bar-3d w-1.5 sm:w-2.5 rounded-t bg-alert/80 transition-all duration-300"
                    style={{ height: `${expPct}%` }}
                  />
                </div>
                <span className="text-[10px] font-bold text-gray-400">T{m.month}</span>
              </div>
            )
          })}
        </div>
        <div className="mt-2 flex items-center justify-end gap-4 text-[11px] font-semibold text-gray-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sage/85" /> Thu nhập
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-alert/80" /> Chi tiêu
          </span>
        </div>
      </div>
    </Card>
  )
}
