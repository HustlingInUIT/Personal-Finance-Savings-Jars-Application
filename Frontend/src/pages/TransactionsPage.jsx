import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { deleteTransaction, getCategories, getTransactions } from '../api'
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

export default function TransactionsPage() {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const { data: txs = [], isLoading } = useQuery({ queryKey: ['transactions'], queryFn: getTransactions })
  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all') // 'all' | 'expense' | 'income'
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [monthFilter, setMonthFilter] = useState('') // '' = tất cả, hoặc 'YYYY-MM'
  const [editingTx, setEditingTx] = useState(null)

  const todayStr = localDateKey()
  const currentMonth = todayStr.slice(0, 7)

  const del = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success('Đã xóa giao dịch.')
    },
    onError: (err) => toast.error(err.message)
  })

  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats])

  const shownCategoryOptions = useMemo(() => {
    return typeFilter === 'all' ? cats : cats.filter((c) => c.type === typeFilter)
  }, [cats, typeFilter])

  const filteredTxs = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    return txs.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false
      if (categoryFilter !== 'all' && String(tx.category_id) !== String(categoryFilter)) return false
      if (monthFilter && (!tx.date || tx.date.slice(0, 7) !== monthFilter)) return false
      if (keyword) {
        const catName = (catById.get(tx.category_id)?.name || 'Khác').toLowerCase()
        const noteText = (tx.note || '').toLowerCase()
        if (!catName.includes(keyword) && !noteText.includes(keyword)) return false
      }
      return true
    })
  }, [txs, typeFilter, categoryFilter, monthFilter, search, catById])

  const { totalIncome, totalExpense, groupedByDate } = useMemo(() => {
    let income = 0
    let expense = 0
    const groups = new Map()

    for (const tx of filteredTxs) {
      const amt = Number(tx.amount) || 0
      if (tx.type === 'income') income += amt
      else expense += amt

      const key = tx.date || 'Không rõ'
      if (!groups.has(key)) {
        groups.set(key, { date: key, items: [], dayIncome: 0, dayExpense: 0 })
      }
      const group = groups.get(key)
      group.items.push(tx)
      if (tx.type === 'income') group.dayIncome += amt
      else group.dayExpense += amt
    }

    return {
      totalIncome: income,
      totalExpense: expense,
      groupedByDate: [...groups.values()]
    }
  }, [filteredTxs])

  const hasActiveFilters =
    Boolean(search.trim()) || typeFilter !== 'all' || categoryFilter !== 'all' || Boolean(monthFilter)

  const resetFilters = () => {
    setSearch('')
    setTypeFilter('all')
    setCategoryFilter('all')
    setMonthFilter('')
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[340px_1fr] items-start">
      {/* Cột trái (sticky trên desktop): Bộ lọc & Thống kê nhanh */}
      <aside className="space-y-4 min-w-0 xl:sticky xl:top-8">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink flex items-center gap-1.5">
              <span aria-hidden="true">🔎</span> Bộ lọc giao dịch
            </h2>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg bg-alert/10 hover:bg-alert/20 px-2.5 py-1 text-[11px] font-bold text-alert transition-colors cursor-pointer"
              >
                ✕ Đặt lại
              </button>
            )}
          </div>

          <div className="relative">
            <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">
              🔍
            </span>
            <input
              type="search"
              placeholder="Tìm theo ghi chú hoặc danh mục..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-mist/50 dark:bg-gray-800 pl-8 pr-3 py-2 text-xs sm:text-sm text-ink placeholder:text-gray-400 outline-none focus:border-sage transition-colors"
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
                className={`rounded-lg px-2 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  typeFilter === val
                    ? 'bg-white dark:bg-gray-900 text-ink shadow-sm'
                    : 'text-gray-500 dark:text-gray-400 hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            <div>
              <label htmlFor="tx-category-filter" className="mb-1 block text-[11px] font-bold uppercase text-gray-400">
                Danh mục
              </label>
              <select
                id="tx-category-filter"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-sage"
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
              <div className="mb-1 flex items-center justify-between">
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
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-xs font-semibold text-ink outline-none focus:border-sage"
              />
            </div>
          </div>
        </Card>

        {txs.length > 0 && (
          <div className="grid grid-cols-3 gap-2.5 xl:grid-cols-1 xl:gap-3">
            <Card className="p-3.5 xl:flex xl:items-center xl:justify-between">
              <div className="text-[11px] font-bold uppercase text-gray-400">Tổng thu</div>
              <div className="mt-1 xl:mt-0 text-xs sm:text-base font-extrabold text-sage">+{vnd(totalIncome)}</div>
            </Card>
            <Card className="p-3.5 xl:flex xl:items-center xl:justify-between">
              <div className="text-[11px] font-bold uppercase text-gray-400">Tổng chi</div>
              <div className="mt-1 xl:mt-0 text-xs sm:text-base font-extrabold text-alert">-{vnd(totalExpense)}</div>
            </Card>
            <Card className="p-3.5 xl:flex xl:items-center xl:justify-between">
              <div className="text-[11px] font-bold uppercase text-gray-400">
                Chênh lệch ({filteredTxs.length})
              </div>
              <div
                className={`mt-1 xl:mt-0 text-xs sm:text-base font-extrabold ${
                  totalIncome - totalExpense >= 0 ? 'text-sage' : 'text-alert'
                }`}
              >
                {totalIncome - totalExpense >= 0 ? '+' : '-'}
                {vnd(Math.abs(totalIncome - totalExpense))}
              </div>
            </Card>
          </div>
        )}
      </aside>

      {/* Cột phải: Danh sách giao dịch gom theo từng ngày */}
      <div className="space-y-4 min-w-0">
        {isLoading ? (
          <Card className="py-10 text-center text-sm text-gray-400">Đang tải lịch sử giao dịch...</Card>
        ) : !txs.length ? (
          <Card className="py-10 text-center space-y-1">
            <div className="text-3xl" aria-hidden="true">📑</div>
            <p className="font-bold text-sm text-ink">Chưa có giao dịch nào được ghi chép</p>
            <p className="text-xs text-gray-400">Bấm nút "+ Thêm giao dịch" để ghi lại khoản thu chi đầu tiên của bạn.</p>
          </Card>
        ) : !groupedByDate.length ? (
          <Card className="py-10 text-center space-y-2">
            <p className="text-sm text-gray-500 dark:text-gray-400">Không tìm thấy giao dịch nào khớp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-bold text-sage hover:underline cursor-pointer"
            >
              Xóa bộ lọc để xem toàn bộ ({txs.length} giao dịch)
            </button>
          </Card>
        ) : (
          groupedByDate.map((group) => (
            <Card key={group.date} className="p-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-mist/60 dark:bg-gray-800/60 px-4 py-2.5 border-b border-gray-100 dark:border-gray-800">
                <span className="flex items-center gap-2 text-xs font-extrabold text-ink">
                  <span>{formatDateHeading(group.date, todayStr)}</span>
                  {group.date > todayStr && (
                    <span className="rounded-full bg-amber/15 px-2 py-0.5 text-[10px] font-bold text-amber" title="Ngày lớn hơn hôm nay nên chưa tính vào thống kê tháng hiện tại">
                      Ngày tương lai
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-3 text-xs font-bold">
                  {group.dayIncome > 0 && <span className="text-sage">+{vnd(group.dayIncome)}</span>}
                  {group.dayExpense > 0 && <span className="text-gray-500 dark:text-gray-400">-{vnd(group.dayExpense)}</span>}
                </div>
              </div>

              <div className="divide-y divide-gray-100 dark:divide-gray-800 p-1.5">
                {group.items.map((t) => {
                  const c = catById.get(t.category_id)
                  const isIncome = t.type === 'income'

                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 p-2.5 hover:bg-mist/50 dark:hover:bg-gray-800/50 rounded-xl transition-all"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center text-xl bg-mist dark:bg-gray-800 rounded-xl">
                          {c?.icon || (isIncome ? '💰' : '💸')}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-bold text-sm text-ink">
                            {t.note || c?.name || 'Giao dịch'}
                          </div>
                          <div className="truncate text-xs text-gray-400">
                            {c?.name || 'Khác'}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                        <span className={`font-extrabold text-sm mr-1 ${isIncome ? 'text-sage' : 'text-ink'}`}>
                          {isIncome ? '+' : '-'}{vnd(t.amount)}
                        </span>
                        <button
                          type="button"
                          aria-label="Chỉnh sửa giao dịch"
                          title="Chỉnh sửa"
                          onClick={() => setEditingTx(t)}
                          className="rounded-lg p-1.5 text-xs text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          aria-label="Xóa giao dịch"
                          title="Xóa"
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
                          className="rounded-lg p-1.5 text-xs text-gray-400 hover:bg-alert/10 hover:text-alert transition-colors cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          ))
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
