import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getDashboard, moveJar } from './api'
import { useFeedback } from './Feedback'

const vnd = (n) => (n || 0).toLocaleString('vi-VN') + ' đ'
const QUICK_STEPS = [100000, 500000, 1000000, 2000000]

export default function JarMoveModal({ jar, initialMode = 'deposit', onClose }) {
  const qc = useQueryClient()
  const { toast } = useFeedback()
  const { data: dashboard } = useQuery({ queryKey: ['dashboard'], queryFn: getDashboard })

  const [mode, setMode] = useState(initialMode) // 'deposit' | 'withdraw'
  const [amountRaw, setAmountRaw] = useState('')

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const availableIncome = Number(dashboard?.summary?.monthlyIncome ?? 0)
  const jarBalance = Number(jar.current_amount || 0)
  const targetAmount = Number(jar.target_amount || 0)
  const remainingToTarget = Math.max(0, targetAmount - jarBalance)

  const isDeposit = mode === 'deposit'
  const maxAllowed = isDeposit ? availableIncome : jarBalance
  const numericAmount = Number(amountRaw) || 0
  const exceedsMax = numericAmount > maxAllowed
  const isValid = numericAmount > 0 && !exceedsMax

  const m = useMutation({
    mutationFn: moveJar,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success(
        isDeposit
          ? `Đã nạp ${vnd(numericAmount)} vào hũ "${jar.name}"`
          : `Đã rút ${vnd(numericAmount)} từ hũ "${jar.name}"`
      )
      onClose()
    }
  })

  const addQuick = (step) => {
    const next = Math.min(maxAllowed > 0 ? maxAllowed : Infinity, numericAmount + step)
    if (next > 0) setAmountRaw(String(Math.floor(next)))
  }

  const nextJarBalance = isDeposit ? jarBalance + numericAmount : Math.max(0, jarBalance - numericAmount)
  const nextAvailable = isDeposit ? Math.max(0, availableIncome - numericAmount) : availableIncome + numericAmount
  const nextPct = targetAmount > 0 ? Math.round((nextJarBalance / targetAmount) * 100) : 0

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!isValid || m.isPending) return
    m.mutate({ id: jar.id, amount: isDeposit ? numericAmount : -numericAmount })
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-3 animate-fadeIn"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`${isDeposit ? 'Nạp tiền vào' : 'Rút tiền từ'} hũ ${jar.name}`}
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 text-ink dark:text-gray-100 space-y-4 shadow-2xl animate-modalPop"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="min-w-0">
            <div className="text-xs font-bold uppercase tracking-wide text-gray-400">Hũ tiết kiệm</div>
            <h3 className="truncate text-lg font-extrabold text-ink">{jar.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Chuyển chế độ Nạp / Rút */}
        <div className="flex gap-1.5 rounded-xl bg-mist dark:bg-gray-800 p-1">
          {[
            ['deposit', '📥 Nạp vào hũ'],
            ['withdraw', '📤 Rút về khả dụng']
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setMode(key)
                setAmountRaw('')
              }}
              className={`flex-1 rounded-lg py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                mode === key
                  ? 'bg-white dark:bg-gray-900 text-ink shadow-sm'
                  : 'text-gray-500 dark:text-gray-400 hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Thông tin số dư hiện tại */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-mist/70 dark:bg-gray-800/70 p-3">
            <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Trong hũ hiện có</div>
            <div className="mt-0.5 text-sm font-extrabold text-ink">{vnd(jarBalance)}</div>
            <div className="mt-0.5 text-[10px] text-gray-400">Mục tiêu: {vnd(targetAmount)}</div>
          </div>
          <div className="rounded-xl bg-mist/70 dark:bg-gray-800/70 p-3">
            <div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">Thu nhập khả dụng</div>
            <div className="mt-0.5 text-sm font-extrabold text-sage">{vnd(availableIncome)}</div>
            <div className="mt-0.5 text-[10px] text-gray-400">
              {isDeposit ? 'Tối đa có thể nạp' : 'Sẽ cộng thêm vào đây'}
            </div>
          </div>
        </div>

        {/* Ô nhập số tiền */}
        <div>
          <label
            htmlFor="jar-move-amount"
            className="mb-1 block text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400"
          >
            Số tiền muốn {isDeposit ? 'nạp' : 'rút'} (VNĐ)
          </label>
          <div className="relative">
            <input
              id="jar-move-amount"
              autoFocus
              inputMode="numeric"
              placeholder="0"
              value={amountRaw ? Number(amountRaw).toLocaleString('vi-VN') : ''}
              onChange={(event) => setAmountRaw(event.target.value.replace(/\D/g, ''))}
              className={`w-full rounded-xl border-2 bg-mist/30 dark:bg-gray-800 p-3 pr-10 text-2xl font-extrabold text-ink placeholder:text-gray-300 dark:placeholder:text-gray-600 outline-none transition-colors ${
                exceedsMax
                  ? 'border-alert focus:border-alert'
                  : 'border-gray-200 dark:border-gray-700 focus:border-sage'
              }`}
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 font-bold text-gray-400">đ</span>
          </div>

          {/* Gợi ý nhanh */}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK_STEPS.map((step) => (
              <button
                key={step}
                type="button"
                disabled={maxAllowed <= 0}
                onClick={() => addQuick(step)}
                className="rounded-lg bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 px-2.5 py-1 text-xs font-semibold text-ink disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                +{step >= 1000000 ? `${step / 1000000}tr` : `${step / 1000}k`}
              </button>
            ))}

            {isDeposit && remainingToTarget > 0 && remainingToTarget <= availableIncome && (
              <button
                type="button"
                onClick={() => setAmountRaw(String(Math.floor(remainingToTarget)))}
                className="rounded-lg bg-sage/15 hover:bg-sage/25 px-2.5 py-1 text-xs font-bold text-sage transition-colors cursor-pointer"
              >
                Đủ mục tiêu ({vnd(remainingToTarget)})
              </button>
            )}

            {maxAllowed > 0 && (
              <button
                type="button"
                onClick={() => setAmountRaw(String(Math.floor(maxAllowed)))}
                className="rounded-lg bg-sage/15 hover:bg-sage/25 px-2.5 py-1 text-xs font-bold text-sage transition-colors cursor-pointer"
              >
                {isDeposit ? 'Tất cả khả dụng' : 'Rút toàn bộ'}
              </button>
            )}

            {amountRaw && (
              <button
                type="button"
                onClick={() => setAmountRaw('')}
                className="ml-auto rounded-lg bg-alert/10 hover:bg-alert/20 px-2.5 py-1 text-xs font-bold text-alert transition-colors cursor-pointer"
              >
                Xóa
              </button>
            )}
          </div>

          {exceedsMax && (
            <p role="alert" className="mt-2 text-xs font-semibold text-alert">
              {isDeposit
                ? `Số tiền vượt quá thu nhập khả dụng hiện có (${vnd(availableIncome)}).`
                : `Số tiền vượt quá số dư hiện tại của hũ (${vnd(jarBalance)}).`}
            </p>
          )}

          {!exceedsMax && maxAllowed <= 0 && (
            <p className="mt-2 text-xs text-amber font-medium">
              {isDeposit
                ? 'Thu nhập khả dụng tháng này đang bằng 0 đ. Hãy ghi nhận thêm khoản thu hoặc điều chỉnh thu nhập khả dụng trước khi nạp.'
                : 'Hũ này hiện chưa có số dư để rút.'}
            </p>
          )}
        </div>

        {/* Xem trước kết quả sau thao tác */}
        {isValid && (
          <div className="rounded-xl border border-sage/20 bg-sage/5 px-3.5 py-2.5 text-xs text-gray-600 dark:text-gray-300 space-y-0.5">
            <div className="font-bold text-ink">Dự kiến sau khi {isDeposit ? 'nạp' : 'rút'}:</div>
            <div>
              Số dư hũ: <b className="text-ink">{vnd(nextJarBalance)}</b> ({nextPct}% mục tiêu) · Khả dụng còn:{' '}
              <b className="text-sage">{vnd(nextAvailable)}</b>
            </div>
          </div>
        )}

        {m.error && <p role="alert" className="text-xs font-semibold text-alert">{m.error.message}</p>}

        <button
          type="submit"
          disabled={!isValid || m.isPending}
          className="w-full rounded-xl bg-sage hover:bg-sage/90 py-3.5 font-bold text-white shadow-md transition-all disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          {m.isPending
            ? 'Đang xử lý...'
            : isDeposit
              ? `Xác nhận nạp ${numericAmount > 0 ? vnd(numericAmount) : ''}`
              : `Xác nhận rút ${numericAmount > 0 ? vnd(numericAmount) : ''}`}
        </button>
      </form>
    </div>,
    document.body
  )
}
