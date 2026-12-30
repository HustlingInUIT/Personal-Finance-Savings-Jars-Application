// budgetUsage.js
// Tính mức sử dụng hạn mức ngân sách theo đúng kỳ:
//  - daily   : chỉ cộng các khoản chi trong ngày hôm nay
//  - monthly : chỉ cộng các khoản chi trong tháng hiện tại
// Ngày giao dịch có dạng 'YYYY-MM-DD' (giờ địa phương), todayDate cũng vậy.

export function isInBudgetPeriod(transactionDate, periodType, todayDate) {
  if (typeof transactionDate !== 'string' || transactionDate.length < 10) return false
  if (periodType === 'daily') return transactionDate.slice(0, 10) === todayDate
  // Mặc định (monthly hoặc giá trị không xác định) tính theo tháng hiện tại
  return transactionDate.slice(0, 7) === todayDate.slice(0, 7)
}

export function getBudgetPeriodLabel(periodType, todayDate) {
  const [year, month, day] = todayDate.split('-')
  return periodType === 'daily' ? `${day}/${month}/${year}` : `Tháng ${Number(month)}/${year}`
}

/**
 * @param budgets      [{ id, category_id, limit_amount, period_type }]
 * @param transactions [{ category_id, amount, type, date }]
 * @param categories   [{ id, name, icon }]
 * @param todayDate    'YYYY-MM-DD'
 */
export function computeBudgetUsage({ budgets = [], transactions = [], categories = [], todayDate }) {
  return budgets.map((budget) => {
    const category = categories.find((item) => item.id === budget.category_id)
    const limit = Number(budget.limit_amount) || 0
    const spent = transactions
      .filter((transaction) =>
        transaction.type === 'expense' &&
        transaction.category_id === budget.category_id &&
        isInBudgetPeriod(transaction.date, budget.period_type, todayDate))
      .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0)
    const percentUsed = limit > 0 ? Math.round((spent / limit) * 100) : 0

    return {
      ...budget,
      category,
      spent,
      period_label: getBudgetPeriodLabel(budget.period_type, todayDate),
      percent_used: percentUsed,
      warning_level: percentUsed >= 100 ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'ok',
      is_exceeded: spent > limit
    }
  })
}
