import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { deleteBudget, updateBudget } from '../api'
import { useFeedback } from '../Feedback'
import { Bar, Card, colorMap, vnd } from './ui'

function BudgetItemCard({ budget }) {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const [editing, setEditing] = useState(false)
  const [limitRaw, setLimitRaw] = useState(String(Math.round(Number(budget.limit_amount) || 0)))
  const [periodType, setPeriodType] = useState(budget.period_type || 'daily')

  const updateM = useMutation({
    mutationFn: updateBudget,
    onSuccess: () => {
      qc.invalidateQueries()
      setEditing(false)
      toast.success('Đã cập nhật hạn mức ngân sách!')
    },
    onError: (err) => toast.error(err.message)
  })

  const deleteM = useMutation({
    mutationFn: deleteBudget,
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success('Đã xóa hạn mức ngân sách.')
    },
    onError: (err) => toast.error(err.message)
  })

  const openEdit = () => {
    setLimitRaw(String(Math.round(Number(budget.limit_amount) || 0)))
    setPeriodType(budget.period_type || 'daily')
    setEditing(true)
  }

  const handleSave = (event) => {
    event.preventDefault()
    const nextLimit = Number(limitRaw)
    if (!nextLimit || nextLimit <= 0 || updateM.isPending) return
    updateM.mutate({
      id: budget.id,
      category_id: budget.category_id,
      limit_amount: nextLimit,
      period_type: periodType
    })
  }

  const handleDelete = async () => {
    const label = budget.category?.name || 'danh mục này'
    const periodName = budget.period_type === 'daily' ? 'hàng ngày' : 'hàng tháng'
    const ok = await confirmDialog({
      title: 'Xóa hạn mức ngân sách?',
      message: `Bạn có chắc muốn xóa hạn mức ${periodName} của "${label}" (${vnd(budget.limit_amount)})?`,
      confirmLabel: 'Xóa hạn mức'
    })
    if (ok) deleteM.mutate(budget.id)
  }

  return (
    <Card hover className="space-y-2.5">
      <div className="flex justify-between items-center gap-2">
        <span className="font-bold flex items-center gap-2 min-w-0">
          <span className="text-xl shrink-0">{budget.category?.icon || '📌'}</span>
          <span className="truncate">{budget.category?.name || 'Khác'}</span>
        </span>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={`text-xs px-2 py-0.5 rounded-full font-bold ${
              budget.period_type === 'daily'
                ? 'bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400'
                : 'bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400'
            }`}
          >
            {budget.period_type === 'daily' ? 'Hàng ngày' : 'Hàng tháng'}
          </span>
          {budget.id && (
            <>
              <button
                type="button"
                onClick={editing ? () => setEditing(false) : openEdit}
                aria-label="Chỉnh sửa hạn mức"
                title="Chỉnh sửa hạn mức"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink transition-colors cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Xóa hạn mức"
                title="Xóa hạn mức"
                className="rounded-lg p-1.5 text-gray-400 hover:bg-alert/10 hover:text-alert transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="rounded-xl bg-mist/70 dark:bg-gray-800/70 p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              aria-label="Kỳ hạn mức"
              value={periodType}
              onChange={(event) => setPeriodType(event.target.value)}
              className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2.5 py-2 text-xs font-semibold text-ink outline-none focus:border-sage"
            >
              <option value="daily">Theo ngày</option>
              <option value="monthly">Theo tháng</option>
            </select>
            <input
              autoFocus
              inputMode="numeric"
              placeholder="Hạn mức (VNĐ)"
              value={limitRaw ? Number(limitRaw).toLocaleString('vi-VN') : ''}
              onChange={(event) => setLimitRaw(event.target.value.replace(/\D/g, ''))}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setEditing(false)
              }}
              className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2.5 py-2 text-xs font-bold text-ink outline-none focus:border-sage"
            />
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-gray-500 hover:bg-gray-200/70 dark:hover:bg-gray-700 transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!Number(limitRaw) || updateM.isPending}
              className="rounded-lg bg-sage hover:bg-sage/90 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40 transition-colors cursor-pointer"
            >
              {updateM.isPending ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 font-medium">
            <span>
              Đã dùng
              {budget.period_label
                ? ` (${budget.period_type === 'daily' ? 'hôm nay' : budget.period_label.toLowerCase()})`
                : ''}
              : {vnd(budget.spent)}
            </span>
            <span>Hạn mức: {vnd(budget.limit_amount)}</span>
          </div>
          <Bar pct={budget.percent_used} cls={colorMap[budget.warning_level]} />
          <div className="flex justify-between items-center text-xs">
            <span className="font-bold text-gray-600 dark:text-gray-400">{budget.percent_used}% hạn mức</span>
            {budget.is_exceeded && (
              <span className="text-alert font-bold">Vượt {vnd(budget.spent - budget.limit_amount)}</span>
            )}
          </div>
        </>
      )}
    </Card>
  )
}

export default function BudgetList({ items = [], filterPeriod = 'all' }) {
  const filtered = filterPeriod === 'all' ? items : items.filter((b) => b.period_type === filterPeriod)

  if (!filtered.length) {
    return (
      <Card className="py-8 text-center text-sm text-gray-400">
        Chưa có hạn mức nào trong mục này.
      </Card>
    )
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {filtered.map((b) => (
        <BudgetItemCard key={b.id ?? `${b.category_id}-${b.period_type}`} budget={b} />
      ))}
    </div>
  )
}
