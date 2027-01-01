import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownToLine, ArrowUpFromLine, CalendarClock, History, PartyPopper, Pencil, Sparkles, Trash2, Zap } from 'lucide-react'
import { deleteJar, getJarAllocations, updateJar } from '../api'
import { localDateKey } from '../dateUtils'
import { useFeedback } from '../Feedback'
import JarMoveModal from '../JarMoveModal'
import { Bar, Card, vnd } from './ui'

function JarEditModal({ jar, maxAllocationPct, onClose }) {
  const qc = useQueryClient()
  const { toast } = useFeedback()

  const [name, setName] = useState(jar.name || '')
  const [targetRaw, setTargetRaw] = useState(String(Math.round(Number(jar.target_amount) || 0)))
  const [allocationPct, setAllocationPct] = useState(Number(jar.allocation_percentage) || 0)
  const [deadline, setDeadline] = useState(jar.deadline || '')

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const m = useMutation({
    mutationFn: updateJar,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success(`Đã cập nhật hũ "${name.trim()}"!`)
      onClose()
    }
  })

  const numericTarget = Number(targetRaw) || 0
  const validPct = allocationPct >= 0 && allocationPct <= maxAllocationPct
  const isValid = Boolean(name.trim()) && numericTarget > 0 && validPct

  const handleSubmit = (event) => {
    event.preventDefault()
    if (!isValid || m.isPending) return
    m.mutate({
      id: jar.id,
      name: name.trim(),
      target_amount: numericTarget,
      allocation_percentage: allocationPct,
      deadline
    })
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-3 animate-fadeIn"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`Chỉnh sửa hũ ${jar.name}`}
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 text-ink dark:text-gray-100 space-y-4 shadow-2xl animate-modalPop"
      >
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3">
          <h3 className="font-bold text-lg text-ink">Chỉnh sửa hũ tiết kiệm</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="jar-edit-name" className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
              Tên hũ
            </label>
            <input
              id="jar-edit-name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ví dụ: Quỹ khẩn cấp..."
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2.5 text-sm text-ink outline-none focus:border-sage"
            />
          </div>

          <div>
            <label htmlFor="jar-edit-target" className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
              Mục tiêu tích lũy (VNĐ)
            </label>
            <input
              id="jar-edit-target"
              inputMode="numeric"
              value={targetRaw ? Number(targetRaw).toLocaleString('vi-VN') : ''}
              onChange={(event) => setTargetRaw(event.target.value.replace(/\D/g, ''))}
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2.5 text-sm font-bold text-ink outline-none focus:border-sage"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="jar-edit-pct" className="mb-1 block text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
                Tự trích thu nhập (tối đa {maxAllocationPct}%)
              </label>
              <input
                id="jar-edit-pct"
                type="number"
                min="0"
                max={maxAllocationPct}
                value={allocationPct}
                onChange={(event) => setAllocationPct(Number(event.target.value))}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2.5 text-sm text-ink outline-none focus:border-sage"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="jar-edit-deadline" className="text-xs font-bold uppercase text-gray-500 dark:text-gray-400">
                  Hạn dự kiến
                </label>
                {deadline && (
                  <button
                    type="button"
                    onClick={() => setDeadline('')}
                    className="text-[11px] font-semibold text-alert hover:underline cursor-pointer"
                  >
                    Bỏ hạn
                  </button>
                )}
              </div>
              <input
                id="jar-edit-deadline"
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
                className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2.5 text-sm text-ink outline-none focus:border-sage"
              />
            </div>
          </div>
        </div>

        {!validPct && (
          <p role="alert" className="text-xs font-semibold text-alert">
            Tỷ lệ tự động trích cho hũ này cần nằm trong khoảng 0% – {maxAllocationPct}%.
          </p>
        )}
        {m.error && <p role="alert" className="text-xs font-semibold text-alert">{m.error.message}</p>}

        <button
          type="submit"
          disabled={!isValid || m.isPending}
          className="w-full rounded-xl bg-sage hover:bg-sage/90 py-3 font-bold text-white shadow-md transition-all disabled:opacity-40 cursor-pointer"
        >
          {m.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
        </button>
      </form>
    </div>,
    document.body
  )
}

function JarHistoryModal({ jar, onClose }) {
  const { data: allocations = [], isLoading } = useQuery({
    queryKey: ['jar-allocations', jar.id],
    queryFn: () => getJarAllocations(jar.id)
  })

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const totalAutoAllocated = allocations.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-3 animate-fadeIn"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Lịch sử hũ ${jar.name}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 text-ink dark:text-gray-100 space-y-4 shadow-2xl animate-modalPop"
      >
        <div className="flex items-start justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-3">
          <div className="min-w-0">
            <h3 className="font-bold text-lg text-ink truncate">Lịch sử hũ &ldquo;{jar.name}&rdquo;</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Các khoản tự động trích từ thu nhập vào hũ này
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="rounded-xl bg-mist/60 dark:bg-gray-800/60 px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-gray-500 dark:text-gray-400">Tổng đã tự động trích</span>
          <b className="text-sm text-sage tabular-nums">+{vnd(totalAutoAllocated)}</b>
        </div>

        {isLoading ? (
          <p className="py-6 text-center text-xs text-gray-400">Đang tải lịch sử phân bổ...</p>
        ) : allocations.length === 0 ? (
          <p className="py-6 text-center text-xs text-gray-400">
            Chưa có khoản tự động trích nào cho hũ này.
          </p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
            {allocations.map((row) => (
              <div key={row.id} className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-gray-900">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-ink">
                    {row.transactionNote || 'Thu nhập tự trích'}
                  </div>
                  <div className="text-[11px] text-gray-400">
                    {row.transactionDate || `Giao dịch #${row.transactionId}`}
                  </div>
                </div>
                <span className="shrink-0 text-sm font-extrabold text-sage tabular-nums">
                  +{vnd(row.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}

function GlassJar3D({ pct = 0, isCompleted = false }) {
  const uid = useId().replace(/:/g, '')
  const clamped = Math.min(Math.max(Number(pct) || 0, 0), 100)
  // Thân bình từ y=24 (đầy 100%) đến y=90 (0%)
  const liquidTop = 90 - (clamped / 100) * 64
  const fillAccent = isCompleted ? 'var(--color-amber)' : 'var(--color-sage)'

  return (
    <div
      aria-hidden="true"
      className="relative w-16 h-22 shrink-0 select-none flex items-center justify-center"
    >
      <svg viewBox="0 0 80 104" className="w-full h-full overflow-visible">
        <defs>
          <clipPath id={`jar-clip-${uid}`}>
            <path d="M21 25 C15 27, 13 34, 13 43 L13 78 C13 87, 19 92, 29 92 L51 92 C61 92, 67 87, 67 78 L67 43 C67 34, 65 27, 59 25 Z" />
          </clipPath>
          <linearGradient id={`jar-lid-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#b7791f" />
            <stop offset="35%" stopColor="#f6ad55" />
            <stop offset="70%" stopColor="#d69e2e" />
            <stop offset="100%" stopColor="#975a16" />
          </linearGradient>
          <linearGradient id={`jar-glass-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {/* Bóng đổ dưới đáy bình */}
        <ellipse cx="40" cy="97" rx="24" ry="4.2" fill="rgb(15 23 42 / 14%)" />

        {/* Thân bình nền kính sau */}
        <path
          d="M21 25 C15 27, 13 34, 13 43 L13 78 C13 87, 19 92, 29 92 L51 92 C61 92, 67 87, 67 78 L67 43 C67 34, 65 27, 59 25 Z"
          fill={`url(#jar-glass-${uid})`}
        />

        {/* Mực chất lỏng / tích lũy dâng theo % */}
        <g clipPath={`url(#jar-clip-${uid})`}>
          {clamped > 0 && (
            <g
              style={{
                transform: `translateY(${liquidTop}px)`,
                transition: 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)'
              }}
            >
              {/* Lớp sóng sau */}
              <g className="animate-jarWave" style={{ opacity: 0.48 }}>
                <path
                  d="M -20 0 Q -5 -4, 10 0 T 40 0 T 70 0 T 100 0 T 130 0 L 130 85 L -20 85 Z"
                  fill={fillAccent}
                />
              </g>
              {/* Lớp chất lỏng chính */}
              <path
                d="M -10 2 Q 8 -2.5, 25 2 T 60 2 T 95 2 L 95 85 L -10 85 Z"
                fill={fillAccent}
                fillOpacity="0.82"
              />
              {/* Mặt thoáng sáng 3D trên đỉnh mực nước */}
              <ellipse cx="40" cy="2.2" rx="25" ry="3.2" fill="#ffffff" fillOpacity="0.28" />
            </g>
          )}

          {/* Đồng xu vàng lấp lánh dưới đáy khi đã có tiền trong hũ */}
          {clamped > 0 && (
            <g opacity="0.92">
              <ellipse cx="31" cy="86.5" rx="7.5" ry="3.3" fill="#f59e0b" stroke="#fde68a" strokeWidth="0.8" />
              {clamped >= 25 && (
                <ellipse cx="47" cy="87" rx="7.5" ry="3.2" fill="#d97706" stroke="#fde68a" strokeWidth="0.8" />
              )}
              {clamped >= 55 && (
                <ellipse cx="39" cy="83.2" rx="7.8" ry="3.3" fill="#fbbf24" stroke="#fef3c7" strokeWidth="0.8" />
              )}
            </g>
          )}
        </g>

        {/* Vệt phản chiếu kính cong 3D mặt trước */}
        <path
          d="M20 33 C18 39, 18 72, 20 81"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeOpacity="0.62"
        />
        <path
          d="M25 36 L25 52"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.4"
        />
        <path
          d="M61 35 C62.5 42, 62.5 70, 60.5 81"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.28"
        />

        {/* Viền thủy tinh ngoài */}
        <path
          d="M21 25 C15 27, 13 34, 13 43 L13 78 C13 87, 19 92, 29 92 L51 92 C61 92, 67 87, 67 78 L67 43 C67 34, 65 27, 59 25 Z"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.18"
          strokeWidth="1.6"
        />

        {/* Cổ bình kính */}
        <rect
          x="20"
          y="18"
          width="40"
          height="6.5"
          rx="3"
          fill="#ffffff"
          fillOpacity="0.45"
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="1.2"
        />

        {/* Nắp gỗ / kim loại 3D */}
        <rect
          x="22"
          y="9.5"
          width="36"
          height="9"
          rx="4"
          fill={`url(#jar-lid-${uid})`}
        />
        <path
          d="M26 12 H50"
          stroke="#fef3c7"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>
    </div>
  )
}

function getDeadlineInfo(deadline) {
  if (!deadline) return null
  const todayStr = localDateKey()
  const [ty, tm, td] = todayStr.split('-').map(Number)
  const [dy, dm, dd] = deadline.split('-').map(Number)
  if (!dy || !dm || !dd) return { text: `Hạn ${deadline}`, tone: 'muted', diffDays: null }
  const diffDays = Math.round((new Date(dy, dm - 1, dd) - new Date(ty, tm - 1, td)) / 86400000)
  if (diffDays > 0) return { text: `Còn ${diffDays} ngày (${deadline})`, tone: diffDays <= 14 ? 'amber' : 'muted', diffDays }
  if (diffDays === 0) return { text: 'Đến hạn hôm nay', tone: 'amber', diffDays: 0 }
  return { text: `Quá hạn ${Math.abs(diffDays)} ngày`, tone: 'alert', diffDays }
}

function getMonthlySuggestion(remainingAmt, diffDays) {
  if (remainingAmt <= 0 || diffDays === null || diffDays <= 0) return null
  const monthsLeft = Math.max(1, Math.ceil(diffDays / 30))
  const perMonth = Math.ceil(remainingAmt / monthsLeft)
  return { perMonth, monthsLeft }
}

export default function JarCard({ j, otherAllocatedPct = 0 }) {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const [moveMode, setMoveMode] = useState(null)
  const [editing, setEditing] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  const currentAmt = Number(j.current_amount) || 0
  const targetAmt = Number(j.target_amount) || 0
  const remainingAmt = Math.max(0, targetAmt - currentAmt)
  const pct = targetAmt > 0 ? Math.round((currentAmt / targetAmt) * 100) : 0
  const isCompleted = targetAmt > 0 && currentAmt >= targetAmt
  const deadlineInfo = getDeadlineInfo(j.deadline)
  const monthlySuggestion = !isCompleted ? getMonthlySuggestion(remainingAmt, deadlineInfo?.diffDays ?? null) : null
  const maxAllocationPct = Math.max(0, 100 - otherAllocatedPct)

  const delM = useMutation({
    mutationFn: deleteJar,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success(
        j.current_amount > 0
          ? `Đã xóa hũ "${j.name}" và hoàn ${vnd(j.current_amount)} về thu nhập khả dụng.`
          : `Đã xóa hũ "${j.name}".`
      )
    },
    onError: (err) => toast.error(err.message)
  })

  const handleDelete = async () => {
    const balanceNote =
      j.current_amount > 0
        ? ` Số dư ${vnd(j.current_amount)} đang có trong hũ sẽ được hoàn lại toàn bộ vào Thu nhập khả dụng tháng này.`
        : ''
    const ok = await confirmDialog({
      title: `Xóa hũ "${j.name}"?`,
      message: `Bạn có chắc muốn xóa hũ tiết kiệm này?${balanceNote}`,
      confirmLabel: 'Xóa hũ'
    })
    if (ok) delM.mutate(j.id)
  }

  return (
    <>
      <Card hover className="flex flex-col justify-between space-y-3">
        <div className="space-y-2.5">
          <div className="flex justify-between items-start gap-2">
            <div className="min-w-0">
              <h4 className="font-bold text-ink text-base truncate">{j.name}</h4>
              {isCompleted && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-sage/15 px-2 py-0.5 text-[10px] font-bold text-sage">
                  <PartyPopper className="h-3 w-3" /> Đã đạt mục tiêu!
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className={`text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-lg ${
                isCompleted ? 'bg-sage text-white' : 'bg-sage/12 text-sage'
              }`}>
                {pct}%
              </span>
              <button
                type="button"
                onClick={() => setShowHistory(true)}
                aria-label={`Lịch sử hũ ${j.name}`}
                title="Xem lịch sử tự trích"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
              >
                <History className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label={`Chỉnh sửa hũ ${j.name}`}
                title="Chỉnh sửa hũ"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                aria-label={`Xóa hũ ${j.name}`}
                title="Xóa hũ"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-alert/10 hover:text-alert transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3.5">
            <GlassJar3D pct={pct} isCompleted={isCompleted} />
            <div className="flex-1 min-w-0 space-y-2">
              <Bar pct={pct} cls={isCompleted ? 'bg-amber' : 'bg-sage'} />

              <div className="text-xs text-gray-500 dark:text-gray-400 space-y-1 tabular-nums">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                  <span>Đã tích lũy: <b className="text-ink">{vnd(currentAmt)}</b></span>
                  <span className="text-gray-400">/ {vnd(targetAmt)}</span>
                </div>
                {!isCompleted && remainingAmt > 0 && (
                  <div className="text-[11px] text-gray-400">
                    Còn thiếu <b className="text-gray-600 dark:text-gray-300">{vnd(remainingAmt)}</b> để hoàn thành
                  </div>
                )}
                {deadlineInfo && (
                  <div
                    className={`flex items-center gap-1 text-[11px] font-medium ${
                      deadlineInfo.tone === 'alert'
                        ? 'text-alert'
                        : deadlineInfo.tone === 'amber'
                          ? 'text-amber'
                          : 'text-gray-400'
                    }`}
                  >
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                    <span>{deadlineInfo.text}</span>
                  </div>
                )}
                {j.allocation_percentage > 0 && (
                  <div className="flex items-center gap-1 text-sage font-semibold text-[11px]">
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                    <span>Tự động trích {j.allocation_percentage}% khi có thu nhập</span>
                  </div>
                )}
                {monthlySuggestion && (
                  <div className="flex items-center gap-1 text-amber font-semibold text-[11px]">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Gợi ý: tiết kiệm thêm <b className="tabular-nums">{vnd(monthlySuggestion.perMonth)}/tháng</b> để kịp hạn
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-2 pt-2.5 border-t border-gray-100 dark:border-gray-800">
          <button
            type="button"
            onClick={() => setMoveMode('deposit')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-sage hover:bg-sage/90 text-white font-bold text-xs transition-all cursor-pointer"
          >
            <ArrowDownToLine className="h-3.5 w-3.5" strokeWidth={2.3} />
            <span>Nạp tiền</span>
          </button>
          <button
            type="button"
            onClick={() => setMoveMode('withdraw')}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-ink font-bold text-xs transition-all cursor-pointer"
          >
            <ArrowUpFromLine className="h-3.5 w-3.5" strokeWidth={2.3} />
            <span>Rút tiền</span>
          </button>
        </div>
      </Card>

      {moveMode && <JarMoveModal jar={j} initialMode={moveMode} onClose={() => setMoveMode(null)} />}
      {editing && (
        <JarEditModal
          jar={j}
          maxAllocationPct={maxAllocationPct}
          onClose={() => setEditing(false)}
        />
      )}
      {showHistory && (
        <JarHistoryModal
          jar={j}
          onClose={() => setShowHistory(false)}
        />
      )}
    </>
  )
}
