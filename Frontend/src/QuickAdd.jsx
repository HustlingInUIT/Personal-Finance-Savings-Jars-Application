// QuickAdd.jsx
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addTransaction, updateTransaction, getCategories } from './api'
import { localDateKey } from './dateUtils'
import { useFeedback } from './Feedback'

const QUICK_AMOUNTS = [10000, 20000, 50000, 100000, 200000, 500000]

export default function QuickAdd({ onClose, initialTransaction = null }) {
  const isEditing = Boolean(initialTransaction?.id)
  const qc = useQueryClient()
  const { toast } = useFeedback()
  const { data: cats = [] } = useQuery({ queryKey: ['categories'], queryFn: getCategories })

  const [type, setType] = useState(initialTransaction?.type || 'expense')
  const [amountRaw, setAmountRaw] = useState(
    initialTransaction?.amount ? String(Math.round(Number(initialTransaction.amount))) : ''
  )
  const [f, setF] = useState({
    category_id: initialTransaction?.category_id ?? initialTransaction?.categoryId ?? null,
    note: initialTransaction?.note || '',
    date: initialTransaction?.date || localDateKey()
  })

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const m = useMutation({
    mutationFn: (payload) =>
      isEditing ? updateTransaction({ id: initialTransaction.id, ...payload }) : addTransaction(payload),
    onSuccess: () => {
      qc.invalidateQueries()
      if (isEditing) {
        toast.success('Đã cập nhật giao dịch!')
      } else {
        toast.success(
          type === 'income'
            ? 'Đã ghi nhận khoản thu & cập nhật số dư!'
            : 'Đã lưu khoản chi tiêu mới!'
        )
      }
      onClose()
    }
  })

  const shownCats = cats.filter((c) => c.type === type)
  const numericAmount = Number(amountRaw)
  const isValid = f.category_id && numericAmount > 0

  const handleAmountChange = (e) => {
    const val = e.target.value.replace(/\D/g, '')
    setAmountRaw(val)
  }

  const addQuickAmount = (val) => {
    const current = Number(amountRaw) || 0
    setAmountRaw(String(current + val))
  }

  const formatDisplayAmount = (valStr) => {
    if (!valStr) return ''
    return Number(valStr).toLocaleString('vi-VN')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!isValid || m.isPending) return
    m.mutate({ ...f, type, amount: numericAmount })
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-3 animate-fadeIn"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch'}
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 text-ink dark:text-gray-100 p-5 space-y-4 shadow-2xl animate-modalPop"
      >
        <div className="flex justify-between items-center border-b border-gray-100 dark:border-gray-800 pb-3">
          <h3 className="font-bold text-lg text-ink">
            {isEditing ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch mới'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex gap-1.5 p-1 bg-mist dark:bg-gray-800 rounded-xl">
          {[['expense', '💸 Chi tiêu'], ['income', '💰 Thu nhập']].map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                setType(v)
                setF({ ...f, category_id: null })
              }}
              className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all cursor-pointer ${
                type === v
                  ? 'bg-white dark:bg-gray-900 text-ink shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-ink'
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {/* Category Selector */}
        <div>
          <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-2">
            Danh mục
          </label>
          {shownCats.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto p-0.5">
              {shownCats.map((c) => {
                const selected = f.category_id === c.id
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setF({ ...f, category_id: c.id })}
                    className={`flex flex-col items-center p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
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
            </div>
          ) : (
            <p className="rounded-xl bg-mist/60 dark:bg-gray-800/60 p-3 text-center text-xs text-gray-500 dark:text-gray-400">
              Chưa có danh mục phù hợp. Bạn có thể thêm ở tab Ngân sách.
            </p>
          )}
        </div>

        {/* Amount Input */}
        <div>
          <label
            htmlFor="quick-add-amount"
            className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1"
          >
            Số tiền (VNĐ)
          </label>
          <div className="relative">
            <input
              id="quick-add-amount"
              autoFocus
              inputMode="numeric"
              placeholder="0"
              value={formatDisplayAmount(amountRaw)}
              onChange={handleAmountChange}
              className="w-full border-2 border-gray-200 dark:border-gray-700 bg-mist/30 dark:bg-gray-800 focus:border-sage rounded-xl p-3 text-2xl font-extrabold text-ink placeholder:text-gray-300 dark:placeholder:text-gray-600 outline-none pr-10 transition-colors"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-gray-400">đ</span>
          </div>

          {/* Quick Amounts */}
          <div className="flex gap-1.5 flex-wrap mt-2">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => addQuickAmount(amt)}
                className="text-xs px-2.5 py-1 rounded-lg bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-ink font-semibold transition-colors cursor-pointer"
              >
                +{amt >= 1000 ? `${amt / 1000}k` : amt}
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

        {/* Note & Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="quick-add-note"
              className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1"
            >
              Ghi chú
            </label>
            <input
              id="quick-add-note"
              placeholder="Ví dụ: Ăn trưa..."
              maxLength={60}
              value={f.note}
              onChange={(e) => setF({ ...f, note: e.target.value })}
              className="w-full border border-gray-200 dark:border-gray-700 focus:border-sage rounded-xl p-2.5 text-sm outline-none bg-white dark:bg-gray-800 text-ink placeholder:text-gray-400 transition-colors"
            />
          </div>
          <div>
            <label
              htmlFor="quick-add-date"
              className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-1"
            >
              Ngày
            </label>
            <input
              id="quick-add-date"
              type="date"
              max={localDateKey()}
              value={f.date}
              onChange={(e) => setF({ ...f, date: e.target.value })}
              className="w-full border border-gray-200 dark:border-gray-700 focus:border-sage rounded-xl p-2.5 text-sm outline-none bg-white dark:bg-gray-800 text-ink transition-colors"
            />
          </div>
        </div>

        {(type === 'income' || initialTransaction?.type === 'income') && (
          <p className="rounded-xl bg-sage/10 px-3 py-2 text-xs font-medium text-sage">
            ⚡ {isEditing
              ? 'Số dư thu nhập khả dụng và phần tự trích vào hũ sẽ được tính toán lại tương ứng.'
              : 'Khoản thu này sẽ tự động cộng vào thu nhập khả dụng và trích % vào các hũ tiết kiệm (nếu có).'}
          </p>
        )}

        {m.error && <p role="alert" className="text-alert text-xs font-semibold">{m.error.message}</p>}

        <button
          type="submit"
          disabled={!isValid || m.isPending}
          className="w-full bg-sage hover:bg-sage/90 text-white py-3.5 rounded-xl font-bold transition-all shadow-md disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          {m.isPending ? 'Đang lưu...' : isEditing ? 'Lưu thay đổi' : 'Lưu giao dịch'}
        </button>
      </form>
    </div>,
    document.body
  )
}
