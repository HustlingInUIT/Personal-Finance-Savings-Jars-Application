import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, RotateCcw, Settings2, Target, TrendingDown, Wallet, X } from 'lucide-react'
import {
  addBudget,
  addCategory,
  deleteCategory,
  getCategories,
  getDashboard,
  resetMonthlyIncomeOffset,
  setMonthlyIncome
} from '../api'
import { useFeedback } from '../Feedback'
import BudgetList from '../components/BudgetList'
import { Card, vnd } from '../components/ui'

export default function BudgetsPage() {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })
  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })

  const [tab, setTab] = useState('all')
  const [f, setF] = useState({ category_id: '', limit_amount: '', period_type: 'daily' })

  const [showAddCat, setShowAddCat] = useState(false)
  const [newCat, setNewCat] = useState({ name: '', icon: '📌', type: 'expense' })

  const addM = useMutation({
    mutationFn: addBudget,
    onSuccess: () => {
      qc.invalidateQueries()
      setF({ category_id: '', limit_amount: '', period_type: 'daily' })
      toast.success('Đã lưu hạn mức ngân sách!')
    },
    onError: (err) => toast.error(err.message)
  })

  const [monthlyIncomeInput, setMonthlyIncomeInput] = useState('')
  const incomeM = useMutation({
    mutationFn: setMonthlyIncome,
    onSuccess: () => {
      qc.invalidateQueries()
      setMonthlyIncomeInput('')
      toast.success('Đã điều chỉnh số dư khả dụng!')
    },
    onError: (err) => toast.error(err.message)
  })

  const resetIncomeM = useMutation({
    mutationFn: resetMonthlyIncomeOffset,
    onSuccess: () => {
      qc.invalidateQueries()
      setMonthlyIncomeInput('')
      toast.success('Đã đồng bộ lại số dư khả dụng theo giao dịch thực tế!')
    },
    onError: (err) => toast.error(err.message)
  })

  const addCatM = useMutation({
    mutationFn: addCategory,
    onSuccess: () => {
      qc.invalidateQueries()
      setNewCat({ name: '', icon: '📌', type: 'expense' })
      toast.success('Đã tạo danh mục mới!')
    },
    onError: (err) => toast.error(err.message)
  })

  const delCatM = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success('Đã xóa danh mục.')
    },
    onError: (err) => toast.error(err.message)
  })

  const expenseCats = cats.filter((c) => c.type === 'expense')

  const budgets = data?.budgets || []
  const dailyCount = budgets.filter((b) => b.period_type === 'daily').length
  const monthlyCount = budgets.filter((b) => b.period_type === 'monthly').length
  const visibleBudgets = tab === 'all' ? budgets : budgets.filter((b) => b.period_type === tab)
  const totalLimit = visibleBudgets.reduce((sum, b) => sum + (Number(b.limit_amount) || 0), 0)
  const totalSpent = visibleBudgets.reduce((sum, b) => sum + (Number(b.spent) || 0), 0)
  const totalRemaining = totalLimit - totalSpent
  const alertCount = visibleBudgets.filter(
    (b) => b.warning_level === 'exceeded' || b.warning_level === 'warning'
  ).length

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_1fr] items-start">
      {/* Cột trái (sticky trên desktop): Form đặt hạn mức & Điều chỉnh số dư */}
      <aside className="space-y-5 min-w-0 xl:sticky xl:top-8">
        <Card className="space-y-4">
          <div className="flex flex-wrap justify-between items-start gap-2">
            <div>
              <h3 className="font-bold text-ink">Thiết lập hạn mức</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                Danh mục đã có hạn mức cùng kỳ sẽ tự cập nhật số tiền mới.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddCat(!showAddCat)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-mist dark:bg-gray-800 px-3 py-1.5 text-xs font-bold text-sage hover:opacity-85 transition-opacity cursor-pointer"
            >
              {showAddCat ? (
                <><X className="h-3.5 w-3.5" /> Đóng danh mục</>
              ) : (
                <><Settings2 className="h-3.5 w-3.5" /> Danh mục</>
              )}
            </button>
          </div>

          {showAddCat && (
            <div className="p-3.5 bg-mist dark:bg-gray-800 rounded-xl space-y-3 border border-sage/20 animate-fadeIn">
              <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase">
                Danh mục hiện tại ({cats.length})
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-0.5">
                {cats.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-1.5 bg-white dark:bg-gray-900 px-2.5 py-1 rounded-xl border border-gray-200 dark:border-gray-700 text-xs"
                  >
                    <span>{c.icon}</span>
                    <span className="font-medium">{c.name}</span>
                    <span className="text-[10px] opacity-50">({c.type === 'expense' ? 'Chi' : 'Thu'})</span>
                    <button
                      type="button"
                      aria-label={`Xóa danh mục ${c.name}`}
                      onClick={async () => {
                        const ok = await confirmDialog({
                          title: `Xóa danh mục "${c.name}"?`,
                          message:
                            'Danh mục này và các hạn mức ngân sách gắn với nó sẽ bị gỡ. Các giao dịch cũ vẫn được giữ lại.',
                          confirmLabel: 'Xóa danh mục'
                        })
                        if (ok) delCatM.mutate(c.id)
                      }}
                      className="ml-0.5 text-gray-400 hover:text-alert font-bold cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <div className="text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase pt-2 border-t border-gray-200 dark:border-gray-700">
                Tạo danh mục mới
              </div>
              <div className="grid grid-cols-[64px_1fr] gap-2">
                <input
                  placeholder="Icon"
                  value={newCat.icon}
                  onChange={(e) => setNewCat({ ...newCat, icon: e.target.value })}
                  className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm text-center bg-white dark:bg-gray-900 text-ink outline-none focus:border-sage"
                />
                <input
                  placeholder="Tên danh mục..."
                  value={newCat.name}
                  onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                  className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm bg-white dark:bg-gray-900 text-ink outline-none focus:border-sage"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newCat.type}
                  onChange={(e) => setNewCat({ ...newCat, type: e.target.value })}
                  className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm bg-white dark:bg-gray-900 text-ink outline-none focus:border-sage"
                >
                  <option value="expense">Chi tiêu</option>
                  <option value="income">Thu nhập</option>
                </select>
                <button
                  type="button"
                  disabled={!newCat.name.trim() || addCatM.isPending}
                  onClick={() => addCatM.mutate(newCat)}
                  className="bg-sage hover:bg-sage/90 text-white rounded-xl py-2 font-bold text-xs disabled:opacity-40 transition-colors cursor-pointer"
                >
                  + Thêm
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
            <select
              value={f.category_id}
              onChange={(e) => setF({ ...f, category_id: e.target.value ? Number(e.target.value) : '' })}
              className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
            >
              <option value="">-- Chọn danh mục --</option>
              {expenseCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
            </select>

            <select
              value={f.period_type}
              onChange={(e) => setF({ ...f, period_type: e.target.value })}
              className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
            >
              <option value="daily">Theo ngày</option>
              <option value="monthly">Theo tháng</option>
            </select>

            <input
              placeholder="Hạn mức (VNĐ)"
              inputMode="numeric"
              value={f.limit_amount ? Number(f.limit_amount).toLocaleString('vi-VN') : ''}
              onChange={(e) => setF({ ...f, limit_amount: e.target.value.replace(/\D/g, '') })}
              className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
            />

            <button
              type="button"
              disabled={!f.category_id || !Number(f.limit_amount) || addM.isPending}
              onClick={() => addM.mutate({ ...f, limit_amount: Number(f.limit_amount) })}
              className="bg-ink text-white rounded-xl py-2.5 font-bold text-sm disabled:opacity-40 hover:opacity-90 transition-all cursor-pointer"
            >
              Lưu hạn mức
            </button>
          </div>
        </Card>

        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
            <h3 className="font-bold text-ink flex items-center gap-2">
              <Wallet className="h-4 w-4 text-sage shrink-0" strokeWidth={2.2} />
              <span>Điều chỉnh số dư khả dụng</span>
            </h3>
            {data && (
              <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                Hiện tại:{' '}
                <b className={(data.summary?.monthlyIncome ?? 0) < 0 ? 'text-alert' : 'text-sage'}>
                  {(data.summary?.monthlyIncome ?? 0) < 0
                    ? `-${vnd(Math.abs(data.summary?.monthlyIncome ?? 0))}`
                    : vnd(data.summary?.monthlyIncome ?? 0)}
                </b>
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
            Mặc định tính bằng <b>Tổng Thu − Tổng Chi − Tiền trong các Hũ</b>. Dùng ô dưới để bù số dư thực tế trong ví.
          </p>
          <div className="space-y-2">
            <input
              placeholder="Nhập số dư thực tế (VNĐ)..."
              inputMode="numeric"
              value={monthlyIncomeInput !== '' ? Number(monthlyIncomeInput).toLocaleString('vi-VN') : ''}
              onChange={(e) => setMonthlyIncomeInput(e.target.value.replace(/\D/g, ''))}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={monthlyIncomeInput === '' || incomeM.isPending}
                onClick={() => incomeM.mutate(Number(monthlyIncomeInput))}
                className="flex-1 bg-sage text-white px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm disabled:opacity-40 hover:bg-sage/90 transition-all cursor-pointer"
              >
                Điều chỉnh
              </button>
              <button
                type="button"
                disabled={resetIncomeM.isPending}
                onClick={() => resetIncomeM.mutate()}
                className="inline-flex items-center gap-1.5 bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-ink px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Tự động
              </button>
            </div>
          </div>
        </Card>
      </aside>

      {/* Cột phải: Thống kê 3 thẻ + Bộ lọc Kỳ & Lưới hạn mức 2–3 cột */}
      <div className="space-y-4 min-w-0">
        {budgets.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase text-gray-400">Tổng hạn mức</div>
                <div className="mt-1 text-base sm:text-lg font-extrabold text-ink tabular-nums truncate">
                  {vnd(totalLimit)}
                </div>
              </div>
              <span className="icon-tile-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist dark:bg-gray-800 text-gray-500 dark:text-gray-300">
                <Target className="h-5 w-5" strokeWidth={2.1} />
              </span>
            </Card>
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase text-gray-400">Đã chi trong kỳ</div>
                <div className="mt-1 text-base sm:text-lg font-extrabold text-alert tabular-nums truncate">
                  {vnd(totalSpent)}
                </div>
              </div>
              <span className="icon-tile-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-alert/12 text-alert">
                <TrendingDown className="h-5 w-5" strokeWidth={2.2} />
              </span>
            </Card>
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase text-gray-400">
                  {alertCount > 0 ? `Còn lại · ${alertCount} cảnh báo` : 'Còn lại'}
                </div>
                <div
                  className={`mt-1 text-base sm:text-lg font-extrabold tabular-nums truncate ${
                    totalRemaining < 0 ? 'text-alert' : 'text-sage'
                  }`}
                >
                  {totalRemaining < 0 ? `-${vnd(Math.abs(totalRemaining))}` : vnd(totalRemaining)}
                </div>
              </div>
              <span
                className={`icon-tile-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  alertCount > 0 ? 'bg-amber/15 text-amber' : 'bg-sage/12 text-sage'
                }`}
              >
                {alertCount > 0 ? (
                  <AlertTriangle className="h-5 w-5" strokeWidth={2.2} />
                ) : (
                  <CheckCircle2 className="h-5 w-5" strokeWidth={2.2} />
                )}
              </span>
            </Card>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {[
            ['all', `Tất cả (${budgets.length})`],
            ['daily', `Hàng ngày (${dailyCount})`],
            ['monthly', `Hàng tháng (${monthlyCount})`]
          ].map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => setTab(v)}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                tab === v
                  ? 'bg-ink text-white shadow-xs'
                  : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-300 hover:bg-mist dark:hover:bg-gray-800'
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {data ? (
          <BudgetList items={budgets} filterPeriod={tab} />
        ) : (
          <Card className="py-8 text-center text-gray-400 text-sm">Đang tải hạn mức...</Card>
        )}
      </div>
    </div>
  )
}
