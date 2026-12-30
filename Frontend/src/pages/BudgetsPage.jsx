import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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

  return (
    <div className="space-y-6">
      {/* Form Thiết lập hạn mức & Quản lý danh mục */}
      <Card>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
          <div>
            <h3 className="font-bold text-ink">Thiết lập hạn mức ngân sách</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Nếu danh mục đã có hạn mức cùng kỳ, hệ thống sẽ cập nhật sang số tiền mới.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddCat(!showAddCat)}
            className="rounded-xl bg-mist dark:bg-gray-800 px-3 py-1.5 text-xs font-bold text-sage hover:opacity-85 transition-opacity cursor-pointer"
          >
            {showAddCat ? '✕ Đóng danh mục' : '⚙️ Quản lý danh mục'}
          </button>
        </div>

        {showAddCat && (
          <div className="mb-4 p-4 bg-mist dark:bg-gray-800 rounded-xl space-y-4 border border-sage/20 animate-fadeIn">
            <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">
              Danh sách danh mục hiện tại
            </div>
            <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto p-0.5">
              {cats.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-1.5 bg-white dark:bg-gray-900 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs"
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
                    className="ml-1 text-gray-400 hover:text-alert font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase pt-2 border-t border-gray-200 dark:border-gray-700">
              Tạo danh mục mới
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                placeholder="Icon (Emoji)"
                value={newCat.icon}
                onChange={(e) => setNewCat({ ...newCat, icon: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm bg-white dark:bg-gray-900 text-ink outline-none focus:border-sage"
              />
              <input
                placeholder="Tên danh mục..."
                value={newCat.name}
                onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                className="border border-gray-200 dark:border-gray-700 rounded-xl p-2 text-sm bg-white dark:bg-gray-900 text-ink outline-none focus:border-sage"
              />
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
                + Thêm danh mục
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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

      {/* Bộ lọc Kỳ & Danh sách hạn mức */}
      <div className="space-y-4">
        <div className="flex gap-2">
          {[
            ['all', 'Tất cả'],
            ['daily', 'Hàng ngày'],
            ['monthly', 'Hàng tháng']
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
          <BudgetList items={data.budgets} filterPeriod={tab} />
        ) : (
          <p className="text-gray-400 text-sm">Đang tải hạn mức...</p>
        )}
      </div>

      {/* Điều chỉnh số dư khả dụng thủ công */}
      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <h3 className="font-bold text-ink">💰 Điều chỉnh số dư khả dụng</h3>
          {data && (
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              Số dư hiện tại:{' '}
              <b className={(data.summary?.monthlyIncome ?? 0) < 0 ? 'text-alert' : 'text-sage'}>
                {(data.summary?.monthlyIncome ?? 0) < 0
                  ? `-${vnd(Math.abs(data.summary?.monthlyIncome ?? 0))}`
                  : vnd(data.summary?.monthlyIncome ?? 0)}
              </b>
            </span>
          )}
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
          Mặc định số dư khả dụng được tính tự động bằng <b>Tổng Thu − Tổng Chi − Tiền trong các Hũ</b>. Dùng ô dưới nếu bạn muốn cộng/trừ bù số dư thực tế trong ví, hoặc bấm <b>Tính theo giao dịch</b> để bỏ phần bù thủ công.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            placeholder="Nhập số dư khả dụng thực tế (VNĐ)..."
            inputMode="numeric"
            value={monthlyIncomeInput !== '' ? Number(monthlyIncomeInput).toLocaleString('vi-VN') : ''}
            onChange={(e) => setMonthlyIncomeInput(e.target.value.replace(/\D/g, ''))}
            className="min-w-[200px] flex-1 border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
          />
          <button
            type="button"
            disabled={monthlyIncomeInput === '' || incomeM.isPending}
            onClick={() => incomeM.mutate(Number(monthlyIncomeInput))}
            className="bg-sage text-white px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm disabled:opacity-40 hover:bg-sage/90 transition-all cursor-pointer"
          >
            Điều chỉnh
          </button>
          <button
            type="button"
            disabled={resetIncomeM.isPending}
            onClick={() => resetIncomeM.mutate()}
            className="bg-mist dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-ink px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer"
          >
            ↺ Tính theo giao dịch
          </button>
        </div>
      </Card>
    </div>
  )
}
