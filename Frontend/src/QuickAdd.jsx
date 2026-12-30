// QuickAdd.jsx
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addCategory, addTransaction, getCategories, getDashboard, updateTransaction } from './api'
import { localDateKey } from './dateUtils'
import { useFeedback } from './Feedback'

const QUICK_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000, 1000000, 5000000]

const EXPENSE_EMOJIS = ['🍜', '☕', '🛵', '🛍️', '🎮', '🏠', '💡', '📱', '🏥', '📚', '🎬', '✈️']
const INCOME_EMOJIS = ['💼', '🎁', '💰', '📈', '🏦', '🧾', '💻', '🤝', '🏆', '🪙']

const vnd = (n) => (Number(n) || 0).toLocaleString('vi-VN') + ' đ'

function shiftDateKey(baseDateStr, deltaDays) {
  const [y, m, d] = baseDateStr.split('-').map(Number)
  return localDateKey(new Date(y, m - 1, d + deltaDays))
}

function getNoteSuggestions(type, categoryName = '') {
  const lower = categoryName.toLowerCase()
  if (type === 'income') {
    if (lower.includes('lương')) return ['Lương tháng', 'Ứng lương', 'Lương tăng ca']
    if (lower.includes('thưởng')) return ['Thưởng dự án', 'Thưởng lễ', 'Tiền mừng']
    return ['Lương tháng', 'Thưởng', 'Thu nhập phụ', 'Hoàn tiền']
  }
  if (lower.includes('ăn')) return ['Ăn sáng', 'Ăn trưa', 'Ăn tối', 'Cà phê', 'Đi chợ']
  if (lower.includes('đi')) return ['Đổ xăng', 'Grab / Taxi', 'Gửi xe', 'Bảo dưỡng xe']
  if (lower.includes('mua')) return ['Quần áo', 'Đồ gia dụng', 'Mua online', 'Quà tặng']
  if (lower.includes('giải trí')) return ['Xem phim', 'Game', 'Du lịch', 'Tụ tập bạn bè']
  if (lower.includes('nhà') || lower.includes('điện')) return ['Tiền nhà', 'Tiền điện', 'Tiền nước', 'Internet']
  return ['Chi tiêu hàng ngày', 'Hóa đơn', 'Cà phê', 'Mua đồ']
}

function formatChipAmount(amt) {
  if (amt >= 1000000) return `+${amt / 1000000}tr`
  return `+${amt / 1000}k`
}

export default function QuickAdd({ onClose, initialTransaction = null }) {
  const isEditing = Boolean(initialTransaction?.id)
  const qc = useQueryClient()
  const { toast } = useFeedback()
  const amountInputRef = useRef(null)
  const submitModeRef = useRef('close')

  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  const { data: dashboard } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })

  const todayStr = localDateKey()
  const yesterdayStr = shiftDateKey(todayStr, -1)
  const twoDaysAgoStr = shiftDateKey(todayStr, -2)

  const [type, setType] = useState(initialTransaction?.type || 'expense')
  const [amountRaw, setAmountRaw] = useState(
    initialTransaction?.amount ? String(Math.round(Number(initialTransaction.amount))) : ''
  )
  const [f, setF] = useState({
    category_id: initialTransaction?.category_id ?? initialTransaction?.categoryId ?? null,
    note: initialTransaction?.note || '',
    date: initialTransaction?.date || todayStr
  })

  // Form tạo danh mục mới ngay trong cửa sổ Thêm giao dịch
  const [showNewCat, setShowNewCat] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatIcon, setNewCatIcon] = useState(type === 'income' ? '💰' : '📌')

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (showNewCat) setShowNewCat(false)
        else onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, showNewCat])

  const txMutation = useMutation({
    mutationFn: (payload) =>
      isEditing ? updateTransaction({ id: initialTransaction.id, ...payload }) : addTransaction(payload),
    onSuccess: () => {
      qc.invalidateQueries()
      if (isEditing) {
        toast.success('Đã cập nhật giao dịch!')
        onClose()
        return
      }
      toast.success(
        type === 'income'
          ? 'Đã ghi nhận khoản thu & cập nhật số dư!'
          : 'Đã lưu khoản chi tiêu mới!'
      )
      if (submitModeRef.current === 'continue') {
        setAmountRaw('')
        setF((prev) => ({ ...prev, note: '' }))
        submitModeRef.current = 'close'
        setTimeout(() => amountInputRef.current?.focus(), 0)
      } else {
        onClose()
      }
    }
  })

  const createCatMutation = useMutation({
    mutationFn: addCategory,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['categories'] })
      if (created?.id) {
        setF((prev) => ({ ...prev, category_id: created.id }))
      }
      setNewCatName('')
      setShowNewCat(false)
      toast.success(`Đã tạo danh mục "${created?.name || newCatName.trim()}"!`)
    },
    onError: (err) => toast.error(err.message)
  })

  const shownCats = useMemo(() => cats.filter((c) => c.type === type), [cats, type])
  const selectedCat = useMemo(
    () => cats.find((c) => c.id === f.category_id) || null,
    [cats, f.category_id]
  )
  const numericAmount = Number(amountRaw) || 0
  const isValid = Boolean(f.category_id) && numericAmount > 0

  const noteSuggestions = useMemo(
    () => getNoteSuggestions(type, selectedCat?.name || ''),
    [type, selectedCat]
  )

  const emojiChoices = type === 'income' ? INCOME_EMOJIS : EXPENSE_EMOJIS

  // Tính toán xem trước ảnh hưởng số dư / hạn mức / tự trích hũ
  const availableBalance = Number(dashboard?.summary?.monthlyIncome ?? 0)
  const preview = useMemo(() => {
    if (numericAmount <= 0) return null

    if (type === 'expense') {
      const baseBalance =
        isEditing && initialTransaction?.type === 'expense'
          ? availableBalance + Number(initialTransaction.amount || 0)
          : isEditing && initialTransaction?.type === 'income'
            ? availableBalance - Number(initialTransaction.amount || 0)
            : availableBalance
      const nextBalance = baseBalance - numericAmount

      const categoryBudgets = (dashboard?.budgets || []).filter(
        (b) => b.category_id === f.category_id
      )
      const budgetImpacts = categoryBudgets.map((b) => {
        const countsInPeriod =
          b.period_type === 'daily'
            ? f.date === todayStr
            : f.date.slice(0, 7) === todayStr.slice(0, 7)
        const baseSpent = Number(b.spent) || 0
        const limit = Number(b.limit_amount) || 0
        const prevContribution =
          isEditing &&
          initialTransaction?.type === 'expense' &&
          initialTransaction?.category_id === f.category_id &&
          (b.period_type === 'daily'
            ? initialTransaction.date === todayStr
            : String(initialTransaction.date || '').slice(0, 7) === todayStr.slice(0, 7))
            ? Number(initialTransaction.amount || 0)
            : 0
        const nextSpent = countsInPeriod ? Math.max(0, baseSpent - prevContribution) + numericAmount : baseSpent
        const nextPct = limit > 0 ? Math.round((nextSpent / limit) * 100) : 0
        return { id: b.id, periodType: b.period_type, limit, nextSpent, nextPct, countsInPeriod }
      })

      return { kind: 'expense', nextBalance, budgetImpacts }
    }

    // Preview tự trích vào các hũ tiết kiệm cho khoản Thu nhập
    const jars = [...(dashboard?.jars || [])].sort((a, b) => (a.id || 0) - (b.id || 0))
    let allocatedTotal = 0
    const jarShares = []
    for (const jar of jars) {
      const pct = Number(jar.allocation_percentage) || 0
      if (pct <= 0) continue
      let share = Math.min(Math.floor((numericAmount * pct) / 100), numericAmount - allocatedTotal)
      const current = Number(jar.current_amount) || 0
      const target = Number(jar.target_amount) || 0
      if (target > 0) share = Math.min(share, Math.max(0, target - current))
      if (share <= 0) continue
      allocatedTotal += share
      jarShares.push({ id: jar.id, name: jar.name, pct, share })
    }
    const netToAvailable = numericAmount - allocatedTotal
    return { kind: 'income', allocatedTotal, netToAvailable, jarShares }
  }, [numericAmount, type, availableBalance, dashboard, f.category_id, f.date, isEditing, initialTransaction, todayStr])

  const handleAmountChange = (e) => {
    setAmountRaw(e.target.value.replace(/\D/g, ''))
  }

  const addQuickAmount = (val) => {
    const current = Number(amountRaw) || 0
    setAmountRaw(String(current + val))
  }

  const handleCreateCategory = () => {
    const trimmed = newCatName.trim()
    if (!trimmed || createCatMutation.isPending) return
    createCatMutation.mutate({
      name: trimmed,
      icon: newCatIcon.trim() || (type === 'income' ? '💰' : '📌'),
      type
    })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!isValid || txMutation.isPending) return
    txMutation.mutate({ ...f, type, amount: numericAmount })
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch'}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 text-ink dark:text-gray-100 p-5 sm:p-6 space-y-5 shadow-2xl animate-modalPop"
      >
        {/* Header */}
        <div className="flex justify-between items-center border-b border-gray-100 dark:border-gray-800 pb-3.5">
          <div>
            <h3 className="font-extrabold text-xl text-ink">
              {isEditing ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch mới'}
            </h3>
            <p className="mt-0.5 text-xs text-gray-400">
              {isEditing
                ? 'Thay đổi sẽ tự động tính lại số dư, ngân sách và phân bổ hũ tiết kiệm.'
                : 'Chọn danh mục, nhập số tiền và xem trước tác động đến số dư của bạn.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-xl p-2 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Nội dung 2 cột trên màn hình vừa & lớn */}
        <div className="grid gap-5 md:grid-cols-[1.08fr_1fr] items-start">
          {/* Cột trái: Loại + Danh mục + Tạo danh mục nhanh */}
          <div className="space-y-4 min-w-0">
            <div className="flex gap-1.5 p-1 bg-mist dark:bg-gray-800 rounded-xl">
              {[['expense', '💸 Chi tiêu'], ['income', '💰 Thu nhập']].map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => {
                    setType(v)
                    setF((prev) => ({ ...prev, category_id: null }))
                    setShowNewCat(false)
                    setNewCatIcon(v === 'income' ? '💰' : '📌')
                  }}
                  className={`flex-1 py-2.5 text-sm font-bold rounded-lg transition-all cursor-pointer ${
                    type === v
                      ? 'bg-white dark:bg-gray-900 text-ink shadow-sm'
                      : 'text-gray-500 dark:text-gray-400 hover:text-ink'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Danh mục ({shownCats.length})
                </label>
                <button
                  type="button"
                  onClick={() => setShowNewCat((visible) => !visible)}
                  className="text-xs font-bold text-sage hover:underline cursor-pointer"
                >
                  {showNewCat ? '✕ Đóng tạo mới' : '+ Tạo danh mục mới'}
                </button>
              </div>

              {/* Lưới danh mục + ô thêm mới */}
              <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto p-0.5">
                {shownCats.map((c) => {
                  const selected = f.category_id === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setF((prev) => ({ ...prev, category_id: c.id }))}
                      className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        selected
                          ? 'border-sage bg-sage/15 text-sage ring-2 ring-sage/25'
                          : 'border-gray-100 dark:border-gray-800 bg-mist/60 dark:bg-gray-800/70 hover:bg-mist dark:hover:bg-gray-800 text-ink'
                      }`}
                    >
                      <span className="text-2xl mb-1">{c.icon}</span>
                      <span className="truncate max-w-full">{c.name}</span>
                    </button>
                  )
                })}

                <button
                  type="button"
                  onClick={() => setShowNewCat(true)}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border border-dashed text-xs font-bold transition-all cursor-pointer ${
                    showNewCat
                      ? 'border-sage bg-sage/10 text-sage'
                      : 'border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:border-sage hover:text-sage'
                  }`}
                >
                  <span className="text-xl mb-1">＋</span>
                  <span>Tạo mới</span>
                </button>
              </div>

              {/* Form tạo danh mục nhanh ngay tại chỗ */}
              {showNewCat && (
                <div className="rounded-xl border border-sage/30 bg-mist/70 dark:bg-gray-800/80 p-3.5 space-y-3 animate-fadeIn">
                  <div className="text-xs font-bold text-ink">
                    Tạo danh mục {type === 'income' ? 'Thu nhập' : 'Chi tiêu'} mới
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {emojiChoices.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setNewCatIcon(emoji)}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg text-base transition-all cursor-pointer ${
                          newCatIcon === emoji
                            ? 'bg-sage/20 ring-2 ring-sage scale-105'
                            : 'bg-white dark:bg-gray-900 hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-[52px_1fr_auto] gap-2">
                    <input
                      aria-label="Biểu tượng danh mục"
                      value={newCatIcon}
                      onChange={(e) => setNewCatIcon(e.target.value)}
                      className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-2 text-center text-base outline-none focus:border-sage"
                    />
                    <input
                      aria-label="Tên danh mục mới"
                      placeholder="Tên danh mục (VD: Cà phê, Học tập...)"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleCreateCategory()
                        }
                      }}
                      className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-xs sm:text-sm text-ink outline-none focus:border-sage"
                    />
                    <button
                      type="button"
                      disabled={!newCatName.trim() || createCatMutation.isPending}
                      onClick={handleCreateCategory}
                      className="rounded-xl bg-sage hover:bg-sage/90 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {createCatMutation.isPending ? 'Đang tạo...' : 'Tạo'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Cột phải: Số tiền + Ngày + Ghi chú + Xem trước tác động */}
          <div className="space-y-4 min-w-0">
            <div>
              <label
                htmlFor="quick-add-amount"
                className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1.5"
              >
                Số tiền (VNĐ)
              </label>
              <div className="relative">
                <input
                  ref={amountInputRef}
                  id="quick-add-amount"
                  autoFocus
                  inputMode="numeric"
                  placeholder="0"
                  value={amountRaw ? Number(amountRaw).toLocaleString('vi-VN') : ''}
                  onChange={handleAmountChange}
                  className="w-full border-2 border-gray-200 dark:border-gray-700 bg-mist/30 dark:bg-gray-800 focus:border-sage rounded-xl p-3 text-2xl font-extrabold text-ink placeholder:text-gray-300 dark:placeholder:text-gray-600 outline-none pr-10 transition-colors"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-gray-400">đ</span>
              </div>

              <div className="flex gap-1.5 flex-wrap mt-2">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => addQuickAmount(amt)}
                    className="text-xs px-2.5 py-1 rounded-lg bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-ink font-semibold transition-colors cursor-pointer"
                  >
                    {formatChipAmount(amt)}
                  </button>
                ))}
                {amountRaw && (
                  <button
                    type="button"
                    onClick={() => setAmountRaw('')}
                    className="text-xs px-2.5 py-1 rounded-lg bg-alert/10 hover:bg-alert/20 text-alert font-bold ml-auto transition-colors cursor-pointer"
                  >
                    Xóa
                  </button>
                )}
              </div>
            </div>

            {/* Ngày giao dịch + chọn nhanh */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="quick-add-date"
                  className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider"
                >
                  Ngày giao dịch
                </label>
                <div className="flex gap-1">
                  {[
                    ['Hôm nay', todayStr],
                    ['Hôm qua', yesterdayStr],
                    ['2 ngày trước', twoDaysAgoStr]
                  ].map(([label, dateVal]) => (
                    <button
                      key={dateVal}
                      type="button"
                      onClick={() => setF((prev) => ({ ...prev, date: dateVal }))}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        f.date === dateVal
                          ? 'bg-sage/20 text-sage'
                          : 'bg-mist dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="quick-add-date"
                type="date"
                max={todayStr}
                value={f.date}
                onChange={(e) => setF((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full border border-gray-200 dark:border-gray-700 focus:border-sage rounded-xl p-2.5 text-sm outline-none bg-white dark:bg-gray-800 text-ink transition-colors"
              />
            </div>

            {/* Ghi chú + gợi ý nhanh */}
            <div>
              <label
                htmlFor="quick-add-note"
                className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1.5"
              >
                Ghi chú
              </label>
              <input
                id="quick-add-note"
                placeholder="Ví dụ: Ăn trưa, đổ xăng..."
                maxLength={100}
                value={f.note}
                onChange={(e) => setF((prev) => ({ ...prev, note: e.target.value }))}
                className="w-full border border-gray-200 dark:border-gray-700 focus:border-sage rounded-xl p-2.5 text-sm outline-none bg-white dark:bg-gray-800 text-ink placeholder:text-gray-400 transition-colors"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {noteSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setF((prev) => ({ ...prev, note: suggestion }))}
                    className="rounded-lg border border-gray-200/80 dark:border-gray-700 px-2.5 py-1 text-[11px] font-semibold text-gray-500 dark:text-gray-300 hover:border-sage hover:text-sage transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            {/* Xem trước tác động đến Số dư / Ngân sách / Hũ tiết kiệm */}
            {preview ? (
              <div className="rounded-xl border border-sage/25 bg-sage/5 p-3.5 space-y-2 text-xs">
                <div className="font-bold text-ink flex items-center gap-1.5">
                  <span aria-hidden="true">⚡</span> Dự kiến sau giao dịch
                </div>

                {preview.kind === 'expense' ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 dark:text-gray-400">Số dư khả dụng còn:</span>
                      <b className={preview.nextBalance < 0 ? 'text-alert' : 'text-sage'}>
                        {preview.nextBalance < 0
                          ? `-${vnd(Math.abs(preview.nextBalance))}`
                          : vnd(preview.nextBalance)}
                      </b>
                    </div>

                    {preview.budgetImpacts.map((b) => (
                      <div key={b.id} className="space-y-1 pt-1.5 border-t border-sage/15">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-500 dark:text-gray-400">
                            Hạn mức {b.periodType === 'daily' ? 'hôm nay' : 'tháng này'}:
                          </span>
                          <b className={b.nextPct >= 100 ? 'text-alert' : b.nextPct >= 80 ? 'text-amber' : 'text-ink'}>
                            {vnd(b.nextSpent)} / {vnd(b.limit)} ({b.nextPct}%)
                          </b>
                        </div>
                        <div className="h-1.5 rounded-full bg-mist dark:bg-gray-800 overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              b.nextPct >= 100 ? 'bg-alert' : b.nextPct >= 80 ? 'bg-amber' : 'bg-sage'
                            }`}
                            style={{ width: `${Math.min(b.nextPct, 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="space-y-1.5">
                    {preview.jarShares.length > 0 ? (
                      <>
                        {preview.jarShares.map((item) => (
                          <div key={item.id} className="flex items-center justify-between gap-2">
                            <span className="text-gray-500 dark:text-gray-400 truncate">
                              🏺 {item.name} ({item.pct}%):
                            </span>
                            <b className="text-amber shrink-0">+{vnd(item.share)}</b>
                          </div>
                        ))}
                        <div className="flex items-center justify-between pt-1.5 border-t border-sage/15">
                          <span className="text-gray-500 dark:text-gray-400">Cộng vào Khả dụng:</span>
                          <b className="text-sage">+{vnd(preview.netToAvailable)}</b>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500 dark:text-gray-400">Cộng vào Khả dụng:</span>
                        <b className="text-sage">+{vnd(preview.netToAvailable)}</b>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-mist/60 dark:bg-gray-800/50 px-3.5 py-2.5 text-xs text-gray-500 dark:text-gray-400">
                Số dư khả dụng hiện tại:{' '}
                <b className={availableBalance < 0 ? 'text-alert' : 'text-sage'}>
                  {availableBalance < 0 ? `-${vnd(Math.abs(availableBalance))}` : vnd(availableBalance)}
                </b>
              </div>
            )}
          </div>
        </div>

        {txMutation.error && (
          <p role="alert" className="text-alert text-xs font-semibold">
            {txMutation.error.message}
          </p>
        )}

        {/* Footer actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 px-5 py-3 text-sm font-bold text-ink transition-colors cursor-pointer"
          >
            Hủy
          </button>

          {!isEditing && (
            <button
              type="submit"
              disabled={!isValid || txMutation.isPending}
              onClick={() => {
                submitModeRef.current = 'continue'
              }}
              className="rounded-xl border border-sage text-sage hover:bg-sage/10 px-5 py-3 text-sm font-bold transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Lưu &amp; thêm tiếp
            </button>
          )}

          <button
            type="submit"
            disabled={!isValid || txMutation.isPending}
            onClick={() => {
              submitModeRef.current = 'close'
            }}
            className="sm:min-w-44 bg-sage hover:bg-sage/90 text-white px-6 py-3 rounded-xl font-bold text-sm transition-all shadow-md disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {txMutation.isPending ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Lưu giao dịch'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  )
}
