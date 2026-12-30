// api.js
import { getSmartSpendingSummary as buildSmartSpendingSummary } from './spendingSummary.js'

const API_URL = 'http://localhost:8080/api'

export const AUTH_STORAGE_KEY = 'fintrack_authenticated_user'
export const UNAUTHORIZED_EVENT = 'fintrack:unauthorized'

// Kiểm tra hạn token (exp trong payload JWT) phía client
export const isTokenExpired = (token) => {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload))
    return typeof exp !== 'number' || Date.now() / 1000 >= exp
  } catch {
    return true
  }
}

const getAuthHeaders = () => {
  try {
    const account = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')
    return {
      'Content-Type': 'application/json',
      ...(account?.token ? { Authorization: `Bearer ${account.token}` } : {})
    }
  } catch {
    return { 'Content-Type': 'application/json' }
  }
}

const apiFetch = async (path, options = {}) => {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...getAuthHeaders(), ...(options.headers || {}) }
  })
  if (response.status === 204) return null
  const data = await response.json().catch(() => null)
  if (response.status === 401) {
    // Token hết hạn / không hợp lệ: xóa phiên và báo App đăng xuất
    localStorage.removeItem(AUTH_STORAGE_KEY)
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    const error = new Error(data?.message || 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')
    error.status = 401
    throw error
  }
  if (!response.ok) {
    const error = new Error(data?.message || 'Không thể truy cập dữ liệu tài chính.')
    error.status = response.status
    throw error
  }
  return data
}

const STORAGE_KEY = 'fintrack_local_db_v1'
const DB_KEY = 'PERSONAL_FINANCE_DB_V1'
const todayStr = () => new Date().toISOString().slice(0, 10)
const localTodayStr = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
const currentMonthStr = () => new Date().toISOString().slice(0, 7) // "YYYY-MM"

const defaultDb = {
  categories: [
    { id: 1, name: 'Ăn uống', type: 'expense', icon: '🍜' },
    { id: 2, name: 'Đi lại', type: 'expense', icon: '🛵' },
    { id: 3, name: 'Mua sắm', type: 'expense', icon: '🛍️' },
    { id: 4, name: 'Giải trí', type: 'expense', icon: '🎮' },
    { id: 5, name: 'Lương', type: 'income', icon: '💼' },
    { id: 6, name: 'Thưởng / Thêm', type: 'income', icon: '🎁' }
  ],
  budgets: [
    { id: 1, category_id: 1, limit_amount: 150000, period_type: 'daily' },
    { id: 2, category_id: 2, limit_amount: 50000, period_type: 'daily' },
    { id: 3, category_id: 3, limit_amount: 2000000, period_type: 'monthly' },
    { id: 4, category_id: 4, limit_amount: 500000, period_type: 'monthly' }
  ],
  transactions: [
    { id: 1, category_id: 1, amount: 45000, type: 'expense', note: 'Phở bò sáng', date: todayStr() },
    { id: 2, category_id: 1, amount: 35000, type: 'expense', note: 'Cơm tấm trưa', date: todayStr() },
    { id: 3, category_id: 2, amount: 30000, type: 'expense', note: 'Đổ xăng', date: todayStr() },
    { id: 4, category_id: 5, amount: 12000000, type: 'income', note: 'Lương tháng này', date: todayStr() }
  ],
  jars: [
    { id: 1, name: 'Du lịch Đà Lạt', target_amount: 10000000, current_amount: 2500000, allocation_percentage: 10, deadline: '2027-03-01' },
    { id: 2, name: 'Quỹ khẩn cấp', target_amount: 15000000, current_amount: 5000000, allocation_percentage: 15, deadline: '2026-12-31' }
  ],
  nid: 100
}

const getAccountScope = () => {
  try {
    const account = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null')
    return account?.id ? `user_${account.id}` : account?.username || 'guest'
  } catch {
    return 'guest'
  }
}

const getDbKey = () => `${DB_KEY}_${getAccountScope()}`

// Lấy dữ liệu tài chính riêng theo tài khoản đăng nhập
const loadDb = () => {
  const scopedKey = getDbKey()
  const raw = localStorage.getItem(scopedKey) || localStorage.getItem(DB_KEY)
  if (!raw) {
    const accountDb = structuredClone(defaultDb)
    localStorage.setItem(scopedKey, JSON.stringify(accountDb))
    return accountDb
  }
  try {
    return JSON.parse(raw)
  } catch {
    const accountDb = structuredClone(defaultDb)
    localStorage.setItem(scopedKey, JSON.stringify(accountDb))
    return accountDb
  }
}

// Lưu dữ liệu vào LocalStorage theo tài khoản
const saveDb = (db) => {
  localStorage.setItem(getDbKey(), JSON.stringify(db))
}

const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 80))

export const getCategories = () => apiFetch('/categories')

export const addCategory = (category) => apiFetch('/categories', {
  method: 'POST',
  body: JSON.stringify(category)
})

export const deleteCategory = (id) => apiFetch(`/categories/${id}`, {
  method: 'DELETE'
})

export const getTransactions = async () => {
  const transactions = await apiFetch('/transactions')
  return transactions.map((transaction) => ({ ...transaction, category_id: transaction.categoryId }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
}

export const smartSpendingSummaryQueryKey = (period, selectedDate) => [
  'smart-spending-summary',
  period,
  selectedDate
]

export const getSmartSpendingSummary = async ({ period = 'month', selectedDate = localTodayStr(), todayDate = localTodayStr() } = {}) => {
  try {
    if (typeof fetch !== 'undefined') {
      const [transactions, categories] = await Promise.all([apiFetch('/transactions'), apiFetch('/categories')])
      return buildSmartSpendingSummary({
        transactions: transactions.map((transaction) => ({ ...transaction, category_id: transaction.categoryId })),
        categories,
        period,
        selectedDate,
        todayDate
      })
    }
  } catch (error) {
    // Hết phiên thì không hiển thị dữ liệu mẫu; chỉ fallback khi offline/test.
    if (error?.status === 401) throw error
  }

  const db = loadDb()
  return buildSmartSpendingSummary({
    transactions: db.transactions,
    categories: db.categories,
    period,
    selectedDate,
    todayDate
  })
}

// Backend (entity Transaction) dùng camelCase: categoryId
export const addTransaction = ({ category_id, categoryId, ...rest }) => apiFetch('/transactions', {
  method: 'POST',
  body: JSON.stringify({ ...rest, categoryId: categoryId ?? category_id })
})

export const deleteTransaction = (id) => apiFetch(`/transactions/${id}`, {
  method: 'DELETE'
})

export const getDashboard = async () => {
  try {
    if (typeof fetch !== 'undefined') {
      const [transactions, categories, budgets, jars, monthlyIncome] = await Promise.all([
        apiFetch('/transactions'),
        apiFetch('/categories'),
        apiFetch('/finance/budgets'),
        apiFetch('/finance/jars'),
        apiFetch(`/finance/monthly-income?month=${new Date().toISOString().slice(0, 7)}`)
      ])

      const normalizedTransactions = transactions.map((transaction) => ({
        ...transaction,
        category_id: transaction.categoryId
      }))
      const expenseTransactions = normalizedTransactions.filter((transaction) => transaction.type === 'expense')
      const todayStr = localTodayStr()
      const todayMap = {}
      let totalToday = 0

      expenseTransactions.forEach((transaction) => {
        const category = categories.find((item) => item.id === transaction.category_id)
        const categoryName = category?.name || 'Khác'
        const categoryIcon = category?.icon || '💸'
        if (transaction.date === todayStr) {
          totalToday += transaction.amount
          if (!todayMap[categoryName]) todayMap[categoryName] = { name: categoryName, icon: categoryIcon, amount: 0 }
          todayMap[categoryName].amount += transaction.amount
        }
      })

      const yearsMap = {}
      expenseTransactions.forEach((transaction) => {
        if (!transaction.date || transaction.date.length < 7) return
        const yearStr = transaction.date.slice(0, 4)
        const monthStr = transaction.date.slice(5, 7)
        if (!yearsMap[yearStr]) {
          yearsMap[yearStr] = {}
          for (let index = 1; index <= 12; index += 1) {
            const monthKey = String(index).padStart(2, '0')
            yearsMap[yearStr][monthKey] = { monthNumber: index, monthKey, total: 0, categories: {} }
          }
        }
        const category = categories.find((item) => item.id === transaction.category_id)
        const categoryName = category?.name || 'Khác'
        const categoryIcon = category?.icon || '💸'
        const monthData = yearsMap[yearStr][monthStr]
        if (monthData) {
          monthData.total += transaction.amount
          if (!monthData.categories[categoryName]) monthData.categories[categoryName] = { name: categoryName, icon: categoryIcon, amount: 0 }
          monthData.categories[categoryName].amount += transaction.amount
        }
      })

      const currentYearStr = String(new Date().getFullYear())
      if (!yearsMap[currentYearStr]) {
        yearsMap[currentYearStr] = {}
        for (let index = 1; index <= 12; index += 1) {
          const monthKey = String(index).padStart(2, '0')
          yearsMap[currentYearStr][monthKey] = { monthNumber: index, monthKey, total: 0, categories: {} }
        }
      }

      const spendingToday = Object.values(todayMap).map((item) => ({
        ...item,
        percentage: totalToday > 0 ? Math.round((item.amount / totalToday) * 100) : 0
      }))

      const structuredYears = Object.keys(yearsMap).sort().reverse().map((yearStr) => {
        const sortedMonths = Object.keys(yearsMap[yearStr]).sort().map((monthKey) => {
          const monthData = yearsMap[yearStr][monthKey]
          const formattedCategories = Object.values(monthData.categories).map((item) => ({
            ...item,
            percentage: monthData.total > 0 ? Math.round((item.amount / monthData.total) * 100) : 0
          }))
          return { ...monthData, categories: formattedCategories }
        })
        return {
          year: yearStr,
          totalYear: sortedMonths.reduce((total, month) => total + month.total, 0),
          months: sortedMonths
        }
      })

      const monthlyIncomeAmount = Number(monthlyIncome?.amount || 0)
      const savingsJarTotal = jars.reduce((total, jar) => total + Number(jar.currentAmount || 0), 0)
      const normalizedBudgets = budgets.map((budget) => {
        const category = categories.find((item) => item.id === budget.categoryId)
        const spent = expenseTransactions
          .filter((transaction) => transaction.category_id === budget.categoryId)
          .reduce((total, transaction) => total + transaction.amount, 0)
        const percentUsed = budget.limitAmount > 0 ? Math.round((spent / budget.limitAmount) * 100) : 0
        return {
          id: budget.id,
          category_id: budget.categoryId,
          limit_amount: budget.limitAmount,
          period_type: budget.periodType,
          category,
          spent,
          percent_used: percentUsed,
          warning_level: percentUsed >= 100 ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'ok',
          is_exceeded: spent > budget.limitAmount
        }
      })

      return {
        summary: {
          totalMoney: monthlyIncomeAmount + savingsJarTotal,
          monthlyIncome: monthlyIncomeAmount,
          savingsJarTotal,
          totalIncome: monthlyIncomeAmount,
          netSavings: monthlyIncomeAmount - (structuredYears[0]?.totalYear || 0)
        },
        budgets: normalizedBudgets,
        jars: jars.map((jar) => ({
          id: jar.id,
          name: jar.name,
          target_amount: jar.targetAmount,
          current_amount: jar.currentAmount,
          allocation_percentage: jar.allocationPercentage,
          deadline: jar.deadline
        })),
        spendingToday,
        structuredYears
      }
    }
  } catch (error) {
    // Hết phiên thì không hiển thị dữ liệu mẫu; chỉ fallback khi backend không truy cập được.
    if (error?.status === 401) throw error
  }

  const db = loadDb()
  const todayStr = localTodayStr()
  const expenseTransactions = db.transactions.filter((transaction) => transaction.type === 'expense')
  const todayMap = {}
  let totalToday = 0

  expenseTransactions.forEach((transaction) => {
    const category = db.categories.find((item) => item.id === transaction.category_id)
    const categoryName = category?.name || 'Khác'
    const categoryIcon = category?.icon || '💸'
    if (transaction.date === todayStr) {
      totalToday += transaction.amount
      if (!todayMap[categoryName]) todayMap[categoryName] = { name: categoryName, icon: categoryIcon, amount: 0 }
      todayMap[categoryName].amount += transaction.amount
    }
  })

  const spendingToday = Object.values(todayMap).map((item) => ({
    ...item,
    percentage: totalToday > 0 ? Math.round((item.amount / totalToday) * 100) : 0
  }))

  const fallbackMonthlyIncome = Number(db.monthlyIncome || 0)
  const fallbackJarTotal = (db.jars || []).reduce((total, jar) => total + Number(jar.current_amount || 0), 0)

  return wait({
    summary: {
      totalMoney: fallbackMonthlyIncome + fallbackJarTotal,
      monthlyIncome: fallbackMonthlyIncome,
      savingsJarTotal: fallbackJarTotal,
      totalIncome: fallbackMonthlyIncome,
      netSavings: fallbackMonthlyIncome
    },
    budgets: (db.budgets || []).map((budget) => {
      const category = db.categories.find((item) => item.id === budget.category_id)
      const spent = expenseTransactions
        .filter((transaction) => transaction.category_id === budget.category_id)
        .reduce((total, transaction) => total + transaction.amount, 0)
      const percentUsed = budget.limit_amount > 0 ? Math.round((spent / budget.limit_amount) * 100) : 0
      return {
        ...budget,
        category,
        spent,
        percent_used: percentUsed,
        warning_level: percentUsed >= 100 ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'ok',
        is_exceeded: spent > budget.limit_amount
      }
    }),
    jars: db.jars || [],
    spendingToday,
    structuredYears: []
  })
}

export const addBudget = (budget) => apiFetch('/finance/budgets', {
  method: 'POST',
  body: JSON.stringify({
    categoryId: budget.category_id,
    limitAmount: budget.limit_amount,
    periodType: budget.period_type
  })
})

export const getJars = () => apiFetch('/finance/jars')

export const createJar = (jar) => apiFetch('/finance/jars', {
  method: 'POST',
  body: JSON.stringify({
    name: jar.name,
    targetAmount: jar.target_amount,
    currentAmount: 0,
    allocationPercentage: jar.allocation_percentage,
    deadline: jar.deadline
  })
})

export const moveJar = ({ id, amount }) => apiFetch(`/finance/jars/${id}/move`, {
  method: 'POST',
  body: JSON.stringify({ amount })
})

export const setMonthlyIncome = (amount) => apiFetch('/finance/monthly-income', {
  method: 'PUT',
  body: JSON.stringify({
    amount,
    month: new Date().toISOString().slice(0, 7)
  })
})