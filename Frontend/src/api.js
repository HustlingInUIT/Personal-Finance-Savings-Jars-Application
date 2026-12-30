// api.js
import { getSmartSpendingSummary as buildSmartSpendingSummary } from './spendingSummary.js'
import { computeBudgetUsage } from './budgetUsage.js'
import { localDateKey, localMonthKey } from './dateUtils.js'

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
const todayStr = localDateKey
const localTodayStr = localDateKey
const currentMonthStr = localMonthKey // "YYYY-MM"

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

const normalizeJar = (jar) => ({
  id: jar.id,
  name: jar.name,
  target_amount: Number(jar.targetAmount ?? jar.target_amount ?? 0),
  current_amount: Number(jar.currentAmount ?? jar.current_amount ?? 0),
  allocation_percentage: Number(jar.allocationPercentage ?? jar.allocation_percentage ?? 0),
  deadline: jar.deadline || ''
})

export const getCategories = () => apiFetch('/categories')

export const getCategoryUsage = () => apiFetch('/categories/usage')

export const addCategory = (category) => apiFetch('/categories', {
  method: 'POST',
  body: JSON.stringify(category)
})

export const updateCategory = ({ id, ...category }) => apiFetch(`/categories/${id}`, {
  method: 'PUT',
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

export const updateTransaction = ({ id, category_id, categoryId, ...rest }) => apiFetch(`/transactions/${id}`, {
  method: 'PUT',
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
        apiFetch(`/finance/monthly-income?month=${currentMonthStr()}`)
      ])

      const normalizedTransactions = transactions.map((transaction) => ({
        ...transaction,
        category_id: transaction.categoryId
      }))
      const expenseTransactions = normalizedTransactions.filter((transaction) => transaction.type === 'expense')
      const todayStr = localTodayStr()
      const currentMonth = currentMonthStr()
      const monthExpenseTotal = expenseTransactions
        .filter((transaction) => typeof transaction.date === 'string' && transaction.date.slice(0, 7) === currentMonth)
        .reduce((total, transaction) => total + (Number(transaction.amount) || 0), 0)

      const monthlyIncomeAmount = Number(monthlyIncome?.amount || 0)
      const savingsJarTotal = jars.reduce((total, jar) => total + Number(jar.currentAmount || 0), 0)
      const normalizedBudgets = computeBudgetUsage({
        budgets: budgets.map((budget) => ({
          id: budget.id,
          category_id: budget.categoryId,
          limit_amount: budget.limitAmount,
          period_type: budget.periodType
        })),
        transactions: expenseTransactions,
        categories,
        todayDate: todayStr
      })

      return {
        summary: {
          totalMoney: monthlyIncomeAmount + savingsJarTotal,
          monthlyIncome: monthlyIncomeAmount,
          savingsJarTotal,
          totalIncome: monthlyIncomeAmount,
          netSavings: monthlyIncomeAmount - monthExpenseTotal
        },
        budgets: normalizedBudgets,
        jars: jars.map(normalizeJar)
      }
    }
  } catch (error) {
    // Hết phiên thì không hiển thị dữ liệu mẫu; chỉ fallback khi backend không truy cập được.
    if (error?.status === 401) throw error
  }

  const db = loadDb()
  const todayStr = localTodayStr()
  const expenseTransactions = db.transactions.filter((transaction) => transaction.type === 'expense')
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
    budgets: computeBudgetUsage({
      budgets: db.budgets || [],
      transactions: expenseTransactions,
      categories: db.categories,
      todayDate: todayStr
    }),
    jars: db.jars || []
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

export const updateBudget = ({ id, ...budget }) => apiFetch(`/finance/budgets/${id}`, {
  method: 'PUT',
  body: JSON.stringify({
    categoryId: budget.category_id,
    limitAmount: budget.limit_amount,
    periodType: budget.period_type
  })
})

export const deleteBudget = (id) => apiFetch(`/finance/budgets/${id}`, {
  method: 'DELETE'
})

export const getJars = async () => {
  const jars = await apiFetch('/finance/jars')
  return (jars || []).map(normalizeJar)
}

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

export const updateJar = ({ id, ...jar }) => apiFetch(`/finance/jars/${id}`, {
  method: 'PUT',
  body: JSON.stringify({
    name: jar.name,
    targetAmount: jar.target_amount,
    allocationPercentage: jar.allocation_percentage,
    deadline: jar.deadline
  })
})

export const deleteJar = (id) => apiFetch(`/finance/jars/${id}`, {
  method: 'DELETE'
})

export const moveJar = ({ id, amount }) => apiFetch(`/finance/jars/${id}/move`, {
  method: 'POST',
  body: JSON.stringify({ amount })
})

export const getJarAllocations = (id) => apiFetch(`/finance/jars/${id}/allocations`)

export const setMonthlyIncome = (amount) => apiFetch('/finance/monthly-income', {
  method: 'PUT',
  body: JSON.stringify({
    amount,
    month: currentMonthStr()
  })
})

export const resetMonthlyIncomeOffset = () => apiFetch('/finance/monthly-income', {
  method: 'PUT',
  body: JSON.stringify({
    reset: true,
    month: currentMonthStr()
  })
})

export const getProfile = () => apiFetch('/auth/me')

export const updateProfile = (profile) => apiFetch('/auth/me', {
  method: 'PUT',
  body: JSON.stringify(profile)
})

export const changePassword = (payload) => apiFetch('/auth/me/password', {
  method: 'PUT',
  body: JSON.stringify(payload)
})

export const changePin = (payload) => apiFetch('/auth/me/pin', {
  method: 'PUT',
  body: JSON.stringify(payload)
})

export const resetUserData = (currentPassword) => apiFetch('/auth/me/reset-data', {
  method: 'POST',
  body: JSON.stringify({ currentPassword })
})

export const deleteAccount = (currentPassword) => apiFetch('/auth/me', {
  method: 'DELETE',
  body: JSON.stringify({ currentPassword })
})