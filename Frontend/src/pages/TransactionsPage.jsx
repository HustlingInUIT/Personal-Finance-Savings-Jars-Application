import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDownUp,
  ChevronDown,
  ChevronUp,
  Pencil,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  TrendingUp
} from 'lucide-react'
import { addTransaction, deleteTransaction, getCategories, getTransactions } from '../api'
import { localDateKey } from '../dateUtils'
import { useFeedback } from '../Feedback'
import QuickAdd from '../QuickAdd'
import { Card, vnd } from '../components/ui'

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

function formatDateHeading(dateStr, todayStr) {
  if (!dateStr || dateStr.length < 10) return dateStr || 'Không rõ ngày'
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number)
  const formatted = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`
  if (dateStr === todayStr) return `Hôm nay · ${formatted}`

  const todayObj = new Date(
    Number(todayStr.slice(0, 4)),
    Number(todayStr.slice(5, 7)) - 1,
    Number(todayStr.slice(8, 10))
  )
  const yesterdayObj = new Date(todayObj.getFullYear(), todayObj.getMonth(), todayObj.getDate() - 1)
  const yesterdayStr = `${yesterdayObj.getFullYear()}-${String(yesterdayObj.getMonth() + 1).padStart(2, '0')}-${String(yesterdayObj.getDate()).padStart(2, '0')}`
  if (dateStr === yesterdayStr) return `Hôm qua · ${formatted}`

  const dateObj = new Date(y, m - 1, d)
  return `${WEEKDAYS[dateObj.getDay()]} · ${formatted}`
}

function groupByDate(list) {
  const groups = new Map()
  for (const tx of list) {
    const key = tx.date || 'Không rõ'
    if (!groups.has(key)) groups.set(key, { date: key, items: [], total: 0 })
    const group = groups.get(key)
    group.items.push(tx)
    group.total += Number(tx.amount) || 0
  }
  return [...groups.values()]
}

function TransactionPanel({
  title,
  Icon,
  kind,
  items,
  total,
  catById,
  todayStr,
  onEdit,
  onDelete,
  hasActiveFilters,
  onResetFilters
}) {
  const isIncome = kind === 'income'
  const groups = useMemo(() => groupByDate(items), [items])

  return (
    <Card className="!p-0 overflow-hidden flex flex-col">
      {/* Header bảng */}
      <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-b border-gray-100 dark:border-gray-800 bg-mist/40 dark:bg-gray-800/40">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`icon-tile-3d flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isIncome ? 'bg-sage/15 text-sage' : 'bg-alert/12 text-alert'}`}>
            <Icon className="h-4 w-4" strokeWidth={2.3} />
          </span>
          <h3 className="font-extrabold text-sm sm:text-base text-ink truncate">{title}</h3>
          <span className="rounded-full bg-mist dark:bg-gray-800 px-2 py-0.5 text-[11px] font-bold text-gray-500 dark:text-gray-300 tabular-nums">
            {items.length}
          </span>
        </div>
        <span className={`shrink-0 text-sm font-extrabold tabular-nums ${isIncome ? 'text-sage' : 'text-alert'}`}>
          {isIncome ? '+' : '-'}{vnd(total)}
        </span>
      </div>

      {/* Nội dung bảng */}
      {groups.length > 0 ? (
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {groups.map((group) => (
            <div key={group.date}>
              <div className="flex items-center justify-between gap-2 bg-mist/60 dark:bg-gray-800/60 px-5 py-2 text-xs">
                <span className="flex items-center gap-2 font-bold text-gray-600 dark:text-gray-300">
                  <span>{formatDateHeading(group.date, todayStr)}</span>
                  {group.date > todayStr && (
                    <span
                      className="rounded-full bg-amber/15 px-2 py-0.5 text-[10px] font-bold text-amber"
                      title="Ngày lớn hơn hôm nay nên chưa tính vào thống kê tháng hiện tại"
                    >
                      Ngày tương lai
                    </span>
                  )}
                </span>
                <span className={`font-bold tabular-nums ${isIncome ? 'text-sage' : 'text-gray-500 dark:text-gray-400'}`}>
                  {isIncome ? '+' : '-'}{vnd(group.total)}
                </span>
              </div>

              <div className="divide-y divide-gray-100 dark:divide-gray-800">
                {group.items.map((t) => {
                  const c = catById.get(t.category_id)
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-mist/50 dark:hover:bg-gray-800/50 transition-colors"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist dark:bg-gray-800 text-xl">
                          {c?.icon || (isIncome ? '💰' : '💸')}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-ink">
                            {t.note || c?.name || 'Giao dịch'}
                          </div>
                          <div className="truncate text-xs text-gray-400">
                            {c?.name || 'Khác'}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className={`mr-1.5 text-sm font-extrabold tabular-nums ${isIncome ? 'text-sage' : 'text-ink'}`}>
                          {isIncome ? '+' : '-'}{vnd(t.amount)}
                        </span>
                        <button
                          type="button"
                          aria-label="Chỉnh sửa giao dịch"
                          title="Chỉnh sửa"
                          onClick={() => onEdit(t)}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Xóa giao dịch"
                          title="Xóa"
                          onClick={() => onDelete(t, c)}
                          className="rounded-lg p-1.5 text-gray-400 hover:bg-alert/10 hover:text-alert transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center py-12 px-5 text-center space-y-2">
          <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${isIncome ? 'bg-sage/10 text-sage' : 'bg-alert/10 text-alert'}`}>
            <Icon className="h-5 w-5" />
          </span>
          <p className="text-xs sm:text-sm font-medium text-gray-400">
            {hasActiveFilters
              ? `Không có khoản ${isIncome ? 'thu nhập' : 'chi tiêu'} nào khớp bộ lọc.`
              : `Chưa có khoản ${isIncome ? 'thu nhập' : 'chi tiêu'} nào.`}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs font-bold text-sage hover:underline cursor-pointer"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      )}
    </Card>
  )
}

export default function TransactionsPage() {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const { data: txs = [], isLoading } = useQuery({ queryKey: ['transactions'], queryFn: getTransactions })
  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all') // 'all' | 'expense' | 'income'
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [sortBy, setSortBy] = useState('newest') // 'newest' | 'oldest' | 'amount_desc' | 'amount_asc'
  const [editingTx, setEditingTx] = useState(null)

  const todayStr = localDateKey()
  const currentMonth = todayStr.slice(0, 7)

  const restore = useMutation({
    mutationFn: addTransaction,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success('Đã hoàn tác giao dịch vừa xóa.')
    },
    onError: (err) => toast.error(err.message)
  })

  const del = useMutation({
    mutationFn: (tx) => deleteTransaction(tx.id),
    onSuccess: (_res, deletedTx) => {
      qc.invalidateQueries()
      toast.success('Đã xóa giao dịch.', {
        duration: 6500,
        action: {
          label: 'Hoàn tác',
          onClick: () => {
            restore.mutate({
              category_id: deletedTx.category_id ?? deletedTx.categoryId,
              amount: Number(deletedTx.amount),
              type: deletedTx.type,
              note: deletedTx.note || '',
              date: deletedTx.date
            })
          }
        }
      })
    },
    onError: (err) => toast.error(err.message)
  })

  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats])

  const shownCategoryOptions = useMemo(() => {
    return typeFilter === 'all' ? cats : cats.filter((c) => c.type === typeFilter)
  }, [cats, typeFilter])

  const filteredTxs = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    const minVal = minAmount === '' ? null : Number(minAmount)
    const maxVal = maxAmount === '' ? null : Number(maxAmount)

    const list = txs.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (categoryFilter !== 'all' && String(tx.category_id) !== String(categoryFilter)) return false
      if (monthFilter && (!tx.date || tx.date.slice(0, 7) !== monthFilter)) return false
      if (dateFrom && (!tx.date || tx.date < dateFrom)) return false
      if (dateTo && (!tx.date || tx.date > dateTo)) return false
      const amt = Number(tx.amount) || 0
      if (minVal !== null && !Number.isNaN(minVal) && amt < minVal) return false
      if (maxVal !== null && !Number.isNaN(maxVal) && amt > maxVal) return false
      if (keyword) {
        const catName = (catById.get(tx.category_id)?.name || 'Khác').toLowerCase()
        const noteText = (tx.note || '').toLowerCase()
        if (!catName.includes(keyword) && !noteText.includes(keyword)) return false
      }
      return true
    })

    const sorted = [...list]
    if (sortBy === 'oldest') {
      sorted.sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.id - b.id)
    } else if (sortBy === 'amount_desc') {
      sorted.sort((a, b) => (Number(b.amount) || 0) - (Number(a.amount) || 0) || b.id - a.id)
    } else if (sortBy === 'amount_asc') {
      sorted.sort((a, b) => (Number(a.amount) || 0) - (Number(b.amount) || 0) || b.id - a.id)
    } else {
      sorted.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.id - a.id)
    }
    return sorted
  }, [txs, typeFilter, categoryFilter, monthFilter, dateFrom, dateTo, minAmount, maxAmount, sortBy, search, catById])

  const { expenseItems, incomeItems, totalExpense, totalIncome } = useMemo(() => {
    const expenses = []
    const incomes = []
    let expSum = 0
    let incSum = 0
    for (const tx of filteredTxs) {
      const amt = Number(tx.amount) || 0
      if (tx.type === 'income') {
        incomes.push(tx)
        incSum += amt
      } else {
        expenses.push(tx)
        expSum += amt
      }
    }
    return { expenseItems: expenses, incomeItems: incomes, totalExpense: expSum, totalIncome: incSum }
  }, [filteredTxs])

  const hasAdvancedActive =
    Boolean(dateFrom) || Boolean(dateTo) || minAmount !== '' || maxAmount !== '' || sortBy !== 'newest'

  const hasActiveFilters =
    Boolean(search.trim()) || typeFilter !== 'all' || categoryFilter !== 'all' || Boolean(monthFilter) || hasAdvancedActive

  const resetFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setCategoryFilter('all')
    setMonthFilter('')
    setDateFrom('')
    setDateTo('')
    setMinAmount('')
    setMaxAmount('')
    setSortBy('newest')
  }

  const handleDelete = async (tx, category) => {
    const isIncome = tx.type === 'income'
    const ok = await confirmDialog({
      title: isIncome ? 'Xóa giao dịch thu nhập?' : 'Xóa giao dịch chi tiêu?',
      message: isIncome
        ? 'Khoản thu này sẽ bị xóa, đồng thời hoàn tác số tiền đã cộng vào thu nhập khả dụng và rút lại phần đã tự trích vào các hũ. Bạn vẫn có thể bấm Hoàn tác ngay sau đó.'
        : `Bạn có chắc muốn xóa khoản chi "${tx.note || category?.name || 'Giao dịch'}" (${vnd(tx.amount)})?`,
      confirmLabel: 'Xóa giao dịch'
    })
    if (ok) del.mutate(tx)
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[360px_1fr] items-start">
      {/* Cột trái (sticky trên desktop): Bộ lọc giao dịch */}
      <aside className="space-y-4 min-w-0 xl:sticky xl:top-6">
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-sage" strokeWidth={2.2} />
              Bộ lọc giao dịch
            </h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg bg-alert/10 hover:bg-alert/20 px-2.5 py-1 text-[11px] font-bold text-alert transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Đặt lại
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="search"
              placeholder="Tìm ghi chú, danh mục..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-mist/50 dark:bg-gray-800 pl-9 pr-3 py-2.5 text-sm text-ink placeholder:text-gray-400 outline-none focus:border-sage transition-colors"
            />
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-mist dark:bg-gray-800 p-1">
            {[
              ['all', 'Tất cả'],
              ['expense', '💸 Chi'],
              ['income', '💰 Thu']
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setTypeFilter(val)
                  setCategoryFilter('all')
                }}
                className={`rounded-lg px-2 py-2 text-xs font-bold transition-all cursor-pointer ${
                  typeFilter === val
                    ? 'bg-white dark:bg-gray-900 text-ink shadow-sm'
                    : 'text-gray-500 dark:text-gray-400 hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="tx-category-filter" className="mb-1.5 block text-[11px] font-bold uppercase text-gray-400">
                Danh mục
              </label>
              <select
                id="tx-category-filter"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2.5 text-xs font-semibold text-ink outline-none focus:border-sage"
              >
                <option value="all">Tất cả danh mục</option>
                {shownCategoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="tx-month-filter" className="text-[11px] font-bold uppercase text-gray-400">
                  Tháng
                </label>
                {monthFilter !== currentMonth && (
                  <button
                    type="button"
                    onClick={() => setMonthFilter(currentMonth)}
                    className="text-[11px] font-bold text-sage hover:underline cursor-pointer"
                  >
                    Tháng này
                  </button>
                )}
              </div>
              <input
                id="tx-month-filter"
                type="month"
                value={monthFilter}
                onChange={(event) => setMonthFilter(event.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2.5 text-xs font-semibold text-ink outline-none focus:border-sage"
              />
            </div>
            <div>
              <label htmlFor="tx-sort-by" className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase text-gray-400">
                <ArrowDownUp className="h-3 w-3" /> Sắp xếp
              </label>
              <select
                id="tx-sort-by"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2.5 text-xs font-semibold text-ink outline-none focus:border-sage"
              >
                <option value="newest">Mới nhất trước</option>
                <option value="oldest">Cũ nhất trước</option>
                <option value="amount_desc">Số tiền cao → thấp</option>
                <option value="amount_asc">Số tiền thấp → cao</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((visible) => !visible)}
              className="flex w-full items-center justify-between rounded-xl bg-mist/70 dark:bg-gray-800/70 px-3 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-mist dark:hover:bg-gray-800 transition-colors cursor-pointer"
            >
              <span>Bộ lọc nâng cao{hasAdvancedActive ? ' •' : ''}</span>
              {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>

            {showAdvanced && (
              <div className="space-y-3 rounded-xl border border-gray-100 dark:border-gray-800 bg-mist/30 dark:bg-gray-800/30 p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="tx-date-from" className="mb-1 block text-[10px] font-bold uppercase text-gray-400">
                      Từ ngày
                    </label>
                    <input
                      id="tx-date-from"
                      type="date"
                      value={dateFrom}
                      onChange={(e) => {
                        setDateFrom(e.target.value)
                        if (e.target.value) setMonthFilter('')
                      }}
                      className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-2 text-[11px] font-semibold text-ink outline-none focus:border-sage"
                    />
                  </div>
                  <div>
                    <label htmlFor="tx-date-to" className="mb-1 block text-[10px] font-bold uppercase text-gray-400">
                      Đến ngày
                    </label>
                    <input
                      id="tx-date-to"
                      type="date"
                      value={dateTo}
                      onChange={(e) => {
                        setDateTo(e.target.value)
                        if (e.target.value) setMonthFilter('')
                      }}
                      className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2 py-2 text-[11px] font-semibold text-ink outline-none focus:border-sage"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="tx-min-amount" className="mb-1 block text-[10px] font-bold uppercase text-gray-400">
                      Từ (VNĐ)
                    </label>
                    <input
                      id="tx-min-amount"
                      type="number"
                      min="0"
                      placeholder="0"
                      value={minAmount}
                      onChange={(e) => setMinAmount(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 py-2 text-[11px] font-semibold text-ink outline-none focus:border-sage"
                    />
                  </div>
                  <div>
                    <label htmlFor="tx-max-amount" className="mb-1 block text-[10px] font-bold uppercase text-gray-400">
                      Đến (VNĐ)
                    </label>
                    <input
                      id="tx-max-amount"
                      type="number"
                      min="0"
                      placeholder="Không giới hạn"
                      value={maxAmount}
                      onChange={(e) => setMaxAmount(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 py-2 text-[11px] font-semibold text-ink outline-none focus:border-sage"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-gray-100 dark:border-gray-800 text-xs text-gray-400 flex items-center justify-between">
            <span>Đang hiển thị</span>
            <b className="text-ink">{filteredTxs.length} / {txs.length} giao dịch</b>
          </div>
        </Card>
      </aside>

      {/* Cột phải: 3 thẻ thống kê + 2 bảng Chi tiêu (trái) & Thu nhập (phải) */}
      <div className="space-y-5 min-w-0">
        {txs.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-400">Tổng thu</div>
                <div className="mt-1 text-base sm:text-lg font-extrabold text-sage tabular-nums">+{vnd(totalIncome)}</div>
              </div>
              <span className="icon-tile-3d flex h-10 w-10 items-center justify-center rounded-xl bg-sage/12 text-sage">
                <TrendingUp className="h-5 w-5" strokeWidth={2.2} />
              </span>
            </Card>
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-400">Tổng chi</div>
                <div className="mt-1 text-base sm:text-lg font-extrabold text-alert tabular-nums">-{vnd(totalExpense)}</div>
              </div>
              <span className="icon-tile-3d flex h-10 w-10 items-center justify-center rounded-xl bg-alert/12 text-alert">
                <TrendingDown className="h-5 w-5" strokeWidth={2.2} />
              </span>
            </Card>
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-400">Chênh lệch</div>
                <div
                  className={`mt-1 text-base sm:text-lg font-extrabold tabular-nums ${
                    totalIncome - totalExpense >= 0 ? 'text-sage' : 'text-alert'
                  }`}
                >
                  {totalIncome - totalExpense >= 0 ? '+' : '-'}
                  {vnd(Math.abs(totalIncome - totalExpense))}
                </div>
              </div>
              <span className="icon-tile-3d flex h-10 w-10 items-center justify-center rounded-xl bg-mist dark:bg-gray-800 text-gray-500 dark:text-gray-300">
                <Scale className="h-5 w-5" strokeWidth={2.1} />
              </span>
            </Card>
          </div>
        )}

        {isLoading ? (
          <Card className="py-10 text-center text-sm text-gray-400">Đang tải lịch sử giao dịch...</Card>
        ) : (
          <div className={`grid gap-5 items-start ${typeFilter === 'all' ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
            {typeFilter !== 'income' && (
              <TransactionPanel
                title="Chi tiêu"
                Icon={TrendingDown}
                kind="expense"
                items={expenseItems}
                total={totalExpense}
                catById={catById}
                todayStr={todayStr}
                onEdit={setEditingTx}
                onDelete={handleDelete}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={resetFilters}
              />
            )}

            {typeFilter !== 'expense' && (
              <TransactionPanel
                title="Thu nhập"
                Icon={TrendingUp}
                kind="income"
                items={incomeItems}
                total={totalIncome}
                catById={catById}
                todayStr={todayStr}
                onEdit={setEditingTx}
                onDelete={handleDelete}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={resetFilters}
              />
            )}
          </div>
        )}
      </div>

      {editingTx && (
        <QuickAdd
          initialTransaction={editingTx}
          onClose={() => setEditingTx(null)}
        />
      )}
    </div>
  )
}
