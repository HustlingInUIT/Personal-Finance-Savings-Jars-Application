import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PiggyBank, Plus, Target } from 'lucide-react'
import { createJar, getJars } from '../api'
import { useFeedback } from '../Feedback'
import JarCard from '../components/JarCard'
import { Bar, Card, vnd } from '../components/ui'

export default function JarsPage() {
  const qc = useQueryClient()
  const { toast } = useFeedback()
  const { data: jars = [], isLoading } = useQuery({ queryKey: ['jars'], queryFn: getJars })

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
  const totalSaved = jars.reduce((sum, jar) => sum + (Number(jar.current_amount) || 0), 0)
  const totalTarget = jars.reduce((sum, jar) => sum + (Number(jar.target_amount) || 0), 0)
  const overallPct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0

  return (
    <div className="grid gap-6 xl:grid-cols-[310px_1fr] items-start">
      {/* Thẻ nhỏ bên trái (sticky trên desktop): Tạo hũ mới */}
      <aside className="min-w-0 xl:sticky xl:top-8">
        <Card className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-bold text-ink">Tạo hũ mới</h3>
            <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400">
              Còn lại <b className="text-sage">{remainingPct}%</b>
            </span>
          </div>

          <div className="space-y-2.5">
            <input
              placeholder="Tên hũ (Mua Laptop, Du lịch...)"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
            />
            <input
              placeholder="Mục tiêu tích lũy (VNĐ)"
              inputMode="numeric"
              value={f.target_amount ? Number(f.target_amount).toLocaleString('vi-VN') : ''}
              onChange={(e) => setF({ ...f, target_amount: e.target.value.replace(/\D/g, '') })}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
            />

            <div className="grid grid-cols-2 xl:grid-cols-1 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1 block">
                  Tự trích thu nhập (%) — đang dùng {totalAllocatedPct}%
                </label>
                <input
                  type="number"
                  min="0"
                  max={remainingPct}
                  value={f.allocation_percentage}
                  onChange={(e) => setF({ ...f, allocation_percentage: Number(e.target.value) })}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-1 block">
                  Hạn dự kiến (nếu có)
                </label>
                <input
                  type="date"
                  value={f.deadline}
                  onChange={(e) => setF({ ...f, deadline: e.target.value })}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 text-sm bg-white dark:bg-gray-800 text-ink outline-none focus:border-sage"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={!f.name.trim() || !Number(f.target_amount) || m.isPending}
              onClick={() => m.mutate({ ...f, target_amount: Number(f.target_amount) })}
              className="w-full inline-flex items-center justify-center gap-1.5 bg-sage text-white rounded-xl py-2.5 font-bold text-sm disabled:opacity-40 hover:bg-sage/90 transition-all shadow-sm cursor-pointer"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              <span>{m.isPending ? 'Đang tạo...' : 'Tạo hũ ngay'}</span>
            </button>
          </div>
          {m.error && <p role="alert" className="text-alert text-xs font-medium">{m.error.message}</p>}
        </Card>
      </aside>

      {/* Cột phải: Thống kê 3 thẻ + Lưới thẻ hũ 3 cột trên màn hình rộng */}
      <div className="space-y-5 min-w-0">
        {jars.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase text-gray-400">Tổng đã tích lũy</div>
                <div className="mt-1 text-base sm:text-lg font-extrabold text-amber tabular-nums truncate">
                  {vnd(totalSaved)}
                </div>
              </div>
              <span className="icon-tile-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber/15 text-amber">
                <PiggyBank className="h-5 w-5" strokeWidth={2.2} />
              </span>
            </Card>
            <Card hover className="p-4 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase text-gray-400">Tổng mục tiêu</div>
                <div className="mt-1 text-base sm:text-lg font-extrabold text-ink tabular-nums truncate">
                  {vnd(totalTarget)}
                </div>
              </div>
              <span className="icon-tile-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mist dark:bg-gray-800 text-gray-500 dark:text-gray-300">
                <Target className="h-5 w-5" strokeWidth={2.1} />
              </span>
            </Card>
            <Card hover className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase text-gray-400">Tiến độ chung</span>
                <span className="text-sm font-extrabold text-sage tabular-nums">{overallPct}%</span>
              </div>
              <Bar pct={overallPct} cls="bg-sage" />
              <div className="text-[11px] text-gray-400">
                {jars.length} hũ · tự trích {totalAllocatedPct}% thu nhập
              </div>
            </Card>
          </div>
        )}

        {isLoading ? (
          <Card className="py-10 text-center text-sm text-gray-400">Đang tải danh sách hũ tiết kiệm...</Card>
        ) : jars.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jars.map((j) => (
              <JarCard
                key={j.id}
                j={j}
                otherAllocatedPct={totalAllocatedPct - (Number(j.allocation_percentage) || 0)}
              />
            ))}
          </div>
        ) : (
          <Card className="py-10 text-center space-y-2">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber/15 text-amber">
              <PiggyBank className="h-6 w-6" />
            </span>
            <p className="font-bold text-sm text-ink">Bạn chưa có hũ tiết kiệm nào</p>
            <p className="text-xs text-gray-400">Tạo hũ ở khung bên cạnh để bắt đầu tích lũy cho mục tiêu của bạn.</p>
          </Card>
        )}
      </div>
    </div>
  )
}
