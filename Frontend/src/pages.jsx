// pages.jsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { 
  getDashboard, 
  getTransactions, 
  getCategories, 
  deleteTransaction, 
  getJars, 
  createJar, 
  addBudget,
  addCategory,
  deleteCategory,
  setMonthlyIncome
} from './api'
import SpendingAnalytics from './SpendingAnalytics'
import JarMoveModal from './JarMoveModal'
import { useFeedback } from './Feedback'

const vnd = (n) => (n || 0).toLocaleString('vi-VN') + ' đ'
const colorMap = { ok: 'bg-sage', warning: 'bg-amber', exceeded: 'bg-alert' }

const Bar = ({ pct, cls }) => (
  <div className="h-2.5 rounded-full bg-mist dark:bg-gray-800 overflow-hidden">
    <div className={`h-full transition-all duration-300 ${cls}`} style={{ width: `${Math.min(pct, 100)}%` }} />
  </div>
)

// Cập nhật Card tự động đổi màu theo chế độ tối
const Card = ({ children, className = '' }) => (
  <div className={`bg-white dark:bg-gray-900 text-ink dark:text-gray-100 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-800 transition-colors ${className}`}>
    {children}
  </div>
)

function BudgetList({ items, filterPeriod = 'all' }) {
  const filtered = filterPeriod === 'all' ? items : items.filter((b) => b.period_type === filterPeriod)

  if (!filtered.length) return <p className="text-sm text-gray-400">Chưa có hạn mức nào trong mục này.</p>

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {filtered.map((b) => (
        <Card key={`${b.category_id}-${b.period_type}`}>
          <div className="flex justify-between items-center mb-1">
            <span className="font-bold flex items-center gap-2">
              <span className="text-xl">{b.category?.icon}</span> {b.category?.name}
            </span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${
              b.period_type === 'daily' ? 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400' : 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400'
            }`}>
              {b.period_type === 'daily' ? 'Hàng ngày' : 'Hàng tháng'}
            </span>
          </div>
          <div className="flex justify-between text-xs text-gray-500 font-medium">
            <span>Đã dùng{b.period_label ? ` (${b.period_type === 'daily' ? 'hôm nay' : b.period_label.toLowerCase()})` : ''}: {vnd(b.spent)}</span>
            <span>Hạn mức: {vnd(b.limit_amount)}</span>
          </div>
          <Bar pct={b.percent_used} cls={colorMap[b.warning_level]} />
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-gray-600 dark:text-gray-400">{b.percent_used}% hạn mức</span>
            {b.is_exceeded && (
              <span className="text-alert font-bold">Vượt {vnd(b.spent - b.limit_amount)}</span>
            )}
          </div>
        </Card>
      ))}
    </div>
  )
}

function JarCard({ j }) {
  const [moveMode, setMoveMode] = useState(null) // 'deposit' | 'withdraw' | null
  const pct = j.target_amount > 0 ? Math.round((j.current_amount / j.target_amount) * 100) : 0

  return (
    <>
      <Card className="flex flex-col justify-between space-y-3">
        <div className="space-y-2">
          <div className="flex justify-between items-start gap-2">
            <h4 className="font-bold text-ink text-base">{j.name}</h4>
            <span className="shrink-0 text-xs font-bold bg-sage/10 text-sage px-2 py-1 rounded-lg">{pct}%</span>
          </div>
          <Bar pct={pct} cls="bg-sage" />
          <div className="text-xs text-gray-500 dark:text-gray-400 space-y-0.5">
            <div>Đã tích lũy: <b className="text-ink">{vnd(j.current_amount)}</b> / {vnd(j.target_amount)}</div>
            {j.deadline && <div>Hạn hoàn thành: {j.deadline}</div>}
            {j.allocation_percentage > 0 && (
              <div className="text-sage font-medium">⚡ Tự động trích {j.allocation_percentage}% khi có thu nhập</div>
            )}
          </div>
        </div>
        <div className="flex gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setMoveMode('deposit')}
            className="flex-1 py-2 rounded-xl bg-sage hover:bg-sage/90 text-white font-bold text-xs transition-all cursor-pointer"
          >
            + Nạp tiền
          </button>
          <button
            type="button"
            onClick={() => setMoveMode('withdraw')}
            className="flex-1 py-2 rounded-xl bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-ink font-bold text-xs transition-all cursor-pointer"
          >
            - Rút tiền
          </button>
        </div>
      </Card>

      {moveMode && (
        <JarMoveModal
          jar={j}
          initialMode={moveMode}
          onClose={() => setMoveMode(null)}
        />
      )}
    </>
  )
}

// DASHBOARD PAGE
export function Dashboard() {
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })

  if (!data) return <div className="p-8 text-center text-gray-400">Đang tải dữ liệu tài chính...</div>

  const { summary = {}, budgets = [], jars = [] } = data

  // Sắp xếp hạn mức: ưu tiên mục đã vượt / sắp vượt lên đầu, lấy tối đa 3 mục tiêu biểu
  const sortedBudgets = [...budgets].sort((a, b) => (b.percent_used || 0) - (a.percent_used || 0))
  const spotlightBudgets = sortedBudgets.slice(0, 3)
  const alertBudgetCount = budgets.filter((b) => b.warning_level === 'exceeded' || b.warning_level === 'warning').length

  // Sắp xếp hũ: ưu tiên hũ đang tích lũy dở gần đạt mục tiêu lên đầu, lấy tối đa 3 hũ tiêu biểu
  const sortedJars = [...jars].sort((a, b) => {
    const pctA = a.target_amount > 0 ? a.current_amount / a.target_amount : 0
    const pctB = b.target_amount > 0 ? b.current_amount / b.target_amount : 0
    const doneA = pctA >= 1 ? 1 : 0
    const doneB = pctB >= 1 ? 1 : 0
    if (doneA !== doneB) return doneA - doneB
    return pctB - pctA
  })
  const spotlightJars = sortedJars.slice(0, 3)

  return (
    <div className="space-y-6">
      {/* 1. Ba thẻ chỉ số tổng quan */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">Tổng tiền</span>
            <span className="text-base" aria-hidden="true">💎</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-ink dark:text-gray-100 mt-1.5">
            {vnd(summary.totalMoney ?? (Number(summary.monthlyIncome || summary.totalIncome || 0) + Number(summary.savingsJarTotal || 0)))}
          </div>
          <div className="text-[11px] text-gray-400 mt-1">Khả dụng + tất cả hũ tiết kiệm</div>
        </Card>

        <Card className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wide">Thu nhập khả dụng</span>
            <span className="text-base" aria-hidden="true">💰</span>
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-sage mt-1.5">
            +{vnd(summary.monthlyIncome ?? summary.totalIncome ?? 0)}
          </div>
          <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1">
            <span>Số dư chưa phân bổ</span>
            <Link to="/budgets" className="font-semibold text-sage hover:underline">Điều chỉnh →</Link>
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
            <Link to="/jars" className="font-semibold text-sage hover:underline">Nạp / Rút →</Link>
          </div>
        </Card>
      </div>

      {/* 2. Khối Phân tích & So sánh chi tiêu hợp nhất (kèm biểu đồ Donut) */}
      <SpendingAnalytics />

      {/* 3. Hai khối tóm tắt nổi bật: Ngân sách & Hũ tiết kiệm */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Tóm tắt Ngân sách */}
        <Card className="flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="font-bold text-ink dark:text-gray-100 flex items-center gap-1.5 truncate">
                  <span aria-hidden="true">⚡</span> Ngân sách nổi bật
                </h3>
                {budgets.length > 0 && (
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    alertBudgetCount > 0
                      ? 'bg-alert/10 text-alert'
                      : 'bg-sage/10 text-sage'
                  }`}>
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
                  <div key={b.id ?? `${b.category_id}-${b.period_type}`} className="rounded-xl border border-gray-100 dark:border-gray-800 p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm flex items-center gap-1.5 truncate">
                        <span>{b.category?.icon || '📌'}</span> {b.category?.name || 'Khác'}
                      </span>
                      <span className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                        b.period_type === 'daily'
                          ? 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400'
                          : 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400'
                      }`}>
                        {b.period_type === 'daily' ? 'Ngày' : 'Tháng'}
                      </span>
                    </div>
                    <Bar pct={b.percent_used} cls={colorMap[b.warning_level]} />
                    <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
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
          </div>

          {budgets.length > spotlightBudgets.length && (
            <p className="mt-3 text-[11px] text-gray-400 text-right">
              Còn {budgets.length - spotlightBudgets.length} hạn mức khác ở tab Ngân sách
            </p>
          )}
        </Card>

        {/* Tóm tắt Hũ tiết kiệm */}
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
                            <span className="text-[10px] font-bold bg-mist dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-1.5 py-0.5 rounded-md" title="Tỷ lệ tự động trích từ thu nhập">
                              ⚡ {j.allocation_percentage}%
                            </span>
                          )}
                          <span className="text-xs font-bold text-sage">{pct}%</span>
                        </div>
                      </div>
                      <Bar pct={pct} cls="bg-sage" />
                      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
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

// TRANSACTIONS PAGE
export function Transactions() {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const { data: txs = [] } = useQuery({ queryKey: ['transactions'], queryFn: getTransactions })
  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  const del = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success('Đã xóa giao dịch.')
    },
    onError: (err) => toast.error(err.message)
  })

  if (!txs.length) return <Card className="text-center py-8 text-gray-400">Chưa có giao dịch nào được ghi chép.</Card>

  return (
    <Card className="p-2 divide-y divide-gray-100 dark:divide-gray-800">
      {txs.map((t) => {
        const c = cats.find((x) => x.id === t.category_id)
        const isIncome = t.type === 'income'

        return (
          <div key={t.id} className="flex items-center justify-between p-3 hover:bg-mist/50 dark:hover:bg-gray-800/50 rounded-xl transition-all">
            <div className="flex items-center gap-3">
              <span className="text-2xl p-2 bg-mist dark:bg-gray-800 rounded-xl">{c?.icon || '💵'}</span>
              <div>
                <div className="font-bold text-sm text-ink">{t.note || c?.name}</div>
                <div className="text-xs text-gray-400">{t.date} · {c?.name}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className={`font-bold text-sm ${isIncome ? 'text-sage' : 'text-ink'}`}>
                {isIncome ? '+' : '-'}{vnd(t.amount)}
              </span>
              <button
                type="button"
                aria-label="Xóa giao dịch"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: isIncome ? 'Xóa giao dịch thu nhập?' : 'Xóa giao dịch chi tiêu?',
                    message: isIncome
                      ? 'Khoản thu này sẽ bị xóa, đồng thời hoàn tác số tiền đã cộng vào thu nhập khả dụng và rút lại phần đã tự trích vào các hũ.'
                      : `Bạn có chắc muốn xóa khoản chi "${t.note || c?.name || 'Giao dịch'}" (${vnd(t.amount)})?`,
                    confirmLabel: 'Xóa giao dịch'
                  })
                  if (ok) del.mutate(t.id)
                }}
                className="text-gray-300 dark:text-gray-600 hover:text-alert p-1 transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        )
      })}
    </Card>
  )
}

// BUDGETS PAGE
export function Budgets() {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const { data } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })
  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  
  const [tab, setTab] = useState('all')
  const [f, setF] = useState({ category_id: '', limit_amount: '', period_type: 'daily' })
  
  // State quản lý form thêm danh mục mới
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
      toast.success('Đã điều chỉnh thu nhập khả dụng tháng này!')
    },
    onError: (err) => toast.error(err.message)
  })

  // Mutation thêm danh mục
  const addCatM = useMutation({
    mutationFn: addCategory,
    onSuccess: () => {
      qc.invalidateQueries()
      setNewCat({ name: '', icon: '📌', type: 'expense' })
      setShowAddCat(false)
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

  const expenseCats = cats.filter(c => c.type === 'expense')

  return ( 
    <div className="space-y-6">
      {/* Form Tạo / Đặt Hạn Mức */}
      <Card>
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-bold text-ink">Thiết lập hạn mức ngân sách</h3>
          <button 
            onClick={() => setShowAddCat(!showAddCat)} 
            className="text-xs font-semibold text-sage hover:underline"
          >
            {showAddCat ? '✕ Đóng quản lý danh mục' : '⚙️ Quản lý danh mục'}
          </button>
        </div>

        {/* Khu vực Quản lý / Thêm & Xóa danh mục */}
        {showAddCat && (
          <div className="mb-4 p-4 bg-mist dark:bg-gray-800 rounded-xl space-y-4 border border-sage/20">
            <div className="text-xs font-bold text-gray-500 uppercase">Danh sách danh mục hiện tại</div>
            <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto p-1">
              {cats.map(c => (
                <div key={c.id} className="flex items-center gap-1.5 bg-white dark:bg-gray-900 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs">
                  <span>{c.icon}</span>
                  <span>{c.name}</span>
                  <span className="text-[10px] opacity-50">({c.type === 'expense' ? 'Chi' : 'Thu'})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmDialog({
                        title: `Xóa danh mục "${c.name}"?`,
                        message: 'Danh mục này sẽ bị xóa khỏi danh sách lựa chọn của bạn.',
                        confirmLabel: 'Xóa danh mục'
                      })
                      if (ok) delCatM.mutate(c.id)
                    }}
                    className="ml-1 text-gray-400 hover:text-alert font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="text-xs font-bold text-gray-500 uppercase pt-2 border-t border-gray-200 dark:border-gray-700">Tạo danh mục mới</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                placeholder="Icon (Emoji)"
                value={newCat.icon}
                onChange={(e) => setNewCat({ ...newCat, icon: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm bg-white dark:bg-gray-900 outline-none"
              />
              <input
                placeholder="Tên danh mục..."
                value={newCat.name}
                onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm bg-white dark:bg-gray-900 outline-none"
              />
              <select
                value={newCat.type}
                onChange={(e) => setNewCat({ ...newCat, type: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm bg-white dark:bg-gray-900 outline-none"
              >
                <option value="expense">Chi tiêu</option>
                <option value="income">Thu nhập</option>
              </select>
              <button
                disabled={!newCat.name}
                onClick={() => addCatM.mutate(newCat)}
                className="bg-sage text-white rounded-xl py-2 font-bold text-xs disabled:opacity-40"
              >
                + Thêm danh mục
              </button>
            </div>
          </div>
        )}

        {/* Form thiết lập hạn mức */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={f.category_id}
            onChange={(e) => setF({ ...f, category_id: Number(e.target.value) })}
            className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
          >
            <option value="">-- Chọn danh mục --</option>
            {expenseCats.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>

          <select
            value={f.period_type}
            onChange={(e) => setF({ ...f, period_type: e.target.value })}
            className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
          >
            <option value="daily">Theo ngày</option>
            <option value="monthly">Theo tháng</option>
          </select>

          <input
            placeholder="Hạn mức (VNĐ)"
            inputMode="numeric"
            value={f.limit_amount ? Number(f.limit_amount).toLocaleString('vi-VN') : ''}
            onChange={(e) => setF({ ...f, limit_amount: e.target.value.replace(/\D/g, '') })}
            className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
          />

          <button
            disabled={!f.category_id || !f.limit_amount}
            onClick={() => addM.mutate({ ...f, limit_amount: Number(f.limit_amount) })}
            className="bg-ink text-white rounded-xl py-2.5 font-medium text-sm disabled:opacity-40 hover:bg-ink/90 transition-all"
          >
            Lưu hạn mức
          </button>
        </div>
      </Card>

      {/* Filter Tabs & List */}
      <div className="space-y-4">
        <div className="flex gap-2">
          {[['all', 'Tất cả'], ['daily', 'Hàng ngày'], ['monthly', 'Hàng tháng']].map(([v, l]) => (
            <button
              key={v}
              onClick={() => setTab(v)}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                tab === v ? 'bg-ink text-white' : 'bg-white dark:bg-gray-900 text-gray-500 hover:bg-mist dark:hover:bg-gray-800'
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {data ? <BudgetList items={data.budgets} filterPeriod={tab} /> : <p className="text-gray-400">Đang tải...</p>}
      </div>
      <Card className="mb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <h3 className="font-bold text-ink">💰 Điều chỉnh thu nhập khả dụng</h3>
          {data && (
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              Số dư hiện tại: <b className="text-sage">{vnd(data.summary?.monthlyIncome ?? 0)}</b>
            </span>
          )}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Các giao dịch thu nhập tự động cộng vào đây (sau khi trích % vào hũ). Dùng mục này khi bạn muốn đặt lại số dư khả dụng của tháng hiện tại theo cách thủ công.
        </p>
        <div className="flex gap-2">
          <input
            placeholder="Nhập số dư thu nhập khả dụng mới (VNĐ)..."
            inputMode="numeric"
            value={monthlyIncomeInput !== '' ? Number(monthlyIncomeInput).toLocaleString('vi-VN') : ''}
            onChange={(e) => setMonthlyIncomeInput(e.target.value.replace(/\D/g, ''))}
            className="flex-1 border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
          />
          <button
            disabled={monthlyIncomeInput === ''}
            onClick={() => incomeM.mutate(Number(monthlyIncomeInput))}
            className="bg-sage text-white px-5 rounded-xl font-bold text-sm disabled:opacity-40 hover:bg-sage/90 transition-all"
          >
            Điều chỉnh
          </button>
        </div>
        {incomeM.error && <p className="text-alert text-xs font-medium mt-2">{incomeM.error.message}</p>}
      </Card>
      
    </div>
  )
}

// JARS PAGE
export function Jars() {
  const qc = useQueryClient()
  const { toast } = useFeedback()
  const { data: jars = [] } = useQuery({ queryKey: ['jars'], queryFn: getJars })
  
  const [f, setF] = useState({ name: '', target_amount: '', allocation_percentage: 0, deadline: '' })

  const m = useMutation({
    mutationFn: createJar,
    onSuccess: () => {
      qc.invalidateQueries()
      setF({ name: '', target_amount: '', allocation_percentage: 0, deadline: '' })
      toast.success('Đã tạo hũ tiết kiệm mới!')
    }
  })

  const totalAllocatedPct = jars.reduce((sum, jar) => sum + (Number(jar.allocation_percentage) || 0), 0)
  const remainingPct = Math.max(0, 100 - totalAllocatedPct)

  return (
    <div className="space-y-6">
      {/* Form Tạo Hũ mới */}
      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="font-bold text-ink">Tạo Hũ tiết kiệm mới</h3>
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
            Đang tự trích: <b className="text-sage">{totalAllocatedPct}%</b> · Còn lại: <b>{remainingPct}%</b>
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <input
            placeholder="Tên hũ (Ví dụ: Mua Laptop, Đi du lịch...)"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
            className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
          />
          <input
            placeholder="Mục tiêu tích lũy (VNĐ)"
            inputMode="numeric"
            value={f.target_amount ? Number(f.target_amount).toLocaleString('vi-VN') : ''}
            onChange={(e) => setF({ ...f, target_amount: e.target.value.replace(/\D/g, '') })}
            className="border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Tự động trích từ Thu Nhập (%)</label>
            <input
              type="number"
              min="0"
              max={remainingPct}
              value={f.allocation_percentage}
              onChange={(e) => setF({ ...f, allocation_percentage: Number(e.target.value) })}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Hạn dự kiến (nếu có)</label>
            <input
              type="date"
              value={f.deadline}
              onChange={(e) => setF({ ...f, deadline: e.target.value })}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 dark:text-white outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              disabled={!f.name || !f.target_amount}
              onClick={() => m.mutate({ ...f, target_amount: Number(f.target_amount) })}
              className="w-full bg-sage text-white rounded-xl py-2.5 font-bold text-sm disabled:opacity-40 hover:bg-sage/90 transition-all shadow-sm"
            >
              Tạo hũ ngay
            </button>
          </div>
        </div>
        {m.error && <p className="text-alert text-xs font-medium mt-3">{m.error.message}</p>}
      </Card>

      {/* Danh sách các Hũ */}
      <div className="grid gap-4 sm:grid-cols-2">
        {jars.map((j) => (
          <JarCard key={j.id} j={j} />
        ))}
      </div>
    </div>
  )
}

