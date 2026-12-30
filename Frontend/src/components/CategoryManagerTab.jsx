import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  addCategory,
  deleteCategory,
  getCategories,
  getCategoryUsage,
  updateCategory
} from '../api'
import { useFeedback } from '../Feedback'

const EMOJI_PRESETS = {
  expense: ['🍜', '🛵', '🛍️', '🎮', '🏠', '💡', '📱', '💊', '📚', '☕', '✈️', '🐾'],
  income: ['💼', '🎁', '💰', '📈', '🏆', '🪙', '💳', '🤝']
}

export default function CategoryManagerTab() {
  const qc = useQueryClient()
  const { toast, confirmDialog } = useFeedback()
  const { data: categories = [], isLoading } = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  const { data: usageMap = {} } = useQuery({ queryKey: ['category-usage'], queryFn: getCategoryUsage })

  const [typeFilter, setTypeFilter] = useState('expense')
  const [newName, setNewName] = useState('')
  const [newIcon, setNewIcon] = useState('📌')
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editIcon, setEditIcon] = useState('')

  const shownCategories = useMemo(
    () => categories.filter((c) => c.type === typeFilter),
    [categories, typeFilter]
  )

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['categories'] })
    qc.invalidateQueries({ queryKey: ['category-usage'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
    qc.invalidateQueries({ queryKey: ['transactions'] })
  }

  const createM = useMutation({
    mutationFn: addCategory,
    onSuccess: () => {
      invalidateAll()
      setNewName('')
      setNewIcon(typeFilter === 'income' ? '💰' : '📌')
      toast.success('Đã tạo danh mục mới!')
    },
    onError: (err) => toast.error(err.message)
  })

  const updateM = useMutation({
    mutationFn: updateCategory,
    onSuccess: () => {
      invalidateAll()
      setEditingId(null)
      toast.success('Đã cập nhật danh mục!')
    },
    onError: (err) => toast.error(err.message)
  })

  const deleteM = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      invalidateAll()
      toast.success('Đã xóa danh mục.')
    },
    onError: (err) => toast.error(err.message)
  })

  const handleCreate = (e) => {
    e.preventDefault()
    if (!newName.trim() || createM.isPending) return
    createM.mutate({ name: newName.trim(), icon: newIcon.trim() || '📌', type: typeFilter })
  }

  const startEdit = (cat) => {
    setEditingId(cat.id)
    setEditName(cat.name || '')
    setEditIcon(cat.icon || '📌')
  }

  const saveEdit = () => {
    if (!editName.trim() || updateM.isPending) return
    updateM.mutate({ id: editingId, name: editName.trim(), icon: editIcon.trim() || '📌' })
  }

  const handleDelete = async (cat) => {
    const count = Number(usageMap?.[cat.id] || 0)
    const ok = await confirmDialog({
      title: `Xóa danh mục "${cat.name}"?`,
      message:
        count > 0
          ? `Danh mục này đang gắn với ${count} giao dịch. Khi xóa, các hạn mức liên quan cũng sẽ bị xóa và các giao dịch cũ sẽ hiển thị là "Khác".`
          : 'Bạn có chắc muốn xóa danh mục này? Các hạn mức ngân sách liên quan (nếu có) cũng sẽ bị xóa.',
      confirmLabel: 'Xóa danh mục'
    })
    if (ok) deleteM.mutate(cat.id)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-mist dark:bg-gray-800 p-1">
        {[
          ['expense', 'Chi tiêu'],
          ['income', 'Thu nhập']
        ].map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => {
              setTypeFilter(val)
              setEditingId(null)
              setNewIcon(val === 'income' ? '💰' : '📌')
            }}
            className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
              typeFilter === val ? 'bg-white dark:bg-gray-900 text-ink shadow-sm' : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Form thêm danh mục nhanh */}
      <form onSubmit={handleCreate} className="rounded-xl border border-gray-100 dark:border-gray-800 bg-mist/30 dark:bg-gray-800/30 p-3 space-y-2.5">
        <div className="flex gap-2">
          <input
            aria-label="Biểu tượng danh mục mới"
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            maxLength={4}
            className="w-12 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-center text-lg outline-none focus:border-sage"
          />
          <input
            placeholder={`Tên danh mục ${typeFilter === 'income' ? 'thu nhập' : 'chi tiêu'} mới...`}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={60}
            className="flex-1 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-ink outline-none focus:border-sage"
          />
          <button
            type="submit"
            disabled={!newName.trim() || createM.isPending}
            className="inline-flex items-center gap-1 rounded-xl bg-sage px-3.5 py-2 text-xs font-bold text-white hover:bg-sage/90 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Thêm
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {EMOJI_PRESETS[typeFilter].map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => setNewIcon(emoji)}
              className={`h-8 w-8 rounded-lg text-base transition-colors cursor-pointer ${
                newIcon === emoji
                  ? 'bg-sage/20 ring-1 ring-sage'
                  : 'bg-white dark:bg-gray-800 hover:bg-mist dark:hover:bg-gray-700'
              }`}
            >
              {emoji}
            </button>
          ))}
        </div>
      </form>

      {/* Danh sách danh mục */}
      {isLoading ? (
        <p className="py-6 text-center text-xs text-gray-400">Đang tải danh mục...</p>
      ) : shownCategories.length === 0 ? (
        <p className="py-6 text-center text-xs text-gray-400">Chưa có danh mục nào.</p>
      ) : (
        <div className="divide-y divide-gray-100 dark:divide-gray-800 rounded-xl border border-gray-100 dark:border-gray-800 overflow-hidden">
          {shownCategories.map((cat) => {
            const count = Number(usageMap?.[cat.id] || 0)
            const isEditing = editingId === cat.id

            return (
              <div key={cat.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white dark:bg-gray-900">
                {isEditing ? (
                  <>
                    <div className="flex flex-1 items-center gap-2 min-w-0">
                      <input
                        aria-label="Biểu tượng chỉnh sửa"
                        value={editIcon}
                        onChange={(e) => setEditIcon(e.target.value)}
                        maxLength={4}
                        className="w-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 py-1 text-center text-base outline-none focus:border-sage"
                      />
                      <input
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit()
                          if (e.key === 'Escape') setEditingId(null)
                        }}
                        maxLength={60}
                        className="flex-1 min-w-0 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-2.5 py-1 text-sm text-ink outline-none focus:border-sage"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={saveEdit}
                        disabled={!editName.trim() || updateM.isPending}
                        aria-label="Lưu danh mục"
                        className="rounded-lg bg-sage/15 p-1.5 text-sage hover:bg-sage/25 cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Hủy chỉnh sửa"
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mist dark:bg-gray-800 text-lg">
                        {cat.icon || '📌'}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-ink">{cat.name}</div>
                        <div className="text-[11px] text-gray-400">{count} giao dịch</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEdit(cat)}
                        aria-label={`Sửa danh mục ${cat.name}`}
                        title="Sửa tên / icon"
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-mist dark:hover:bg-gray-800 hover:text-ink cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        aria-label={`Xóa danh mục ${cat.name}`}
                        title="Xóa danh mục"
                        className="rounded-lg p-1.5 text-gray-400 hover:bg-alert/10 hover:text-alert cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
