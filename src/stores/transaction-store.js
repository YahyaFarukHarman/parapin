import { create } from 'zustand'
import db from '@/lib/db'

export const useTransactionStore = create((set, get) => ({
  transactions: [],
  monthlyBudget: null,

  loadTransactions: async () => {
    const transactions = await db.transactions.orderBy('date').reverse().toArray()
    set({ transactions })
  },

  addTransaction: async (transaction) => {
    const id = crypto.randomUUID()
    const record = { ...transaction, id, createdAt: new Date().toISOString() }
    await db.transactions.add(record)
    set((state) => ({ transactions: [record, ...state.transactions] }))
    return record
  },

  updateTransaction: async (id, updates) => {
    await db.transactions.update(id, updates)
    set((state) => ({
      transactions: state.transactions.map((t) => (t.id === id ? { ...t, ...updates } : t))
    }))
  },

  deleteTransaction: async (id) => {
    await db.transactions.delete(id)
    set((state) => ({ transactions: state.transactions.filter((t) => t.id !== id) }))
  },

  getMonthlySummary: () => {
    const { transactions } = get()
    const now = new Date()
    const month = now.getMonth()
    const year = now.getFullYear()

    return transactions
      .filter((t) => {
        const d = new Date(t.date)
        return d.getMonth() === month && d.getFullYear() === year
      })
      .reduce(
        (acc, t) => {
          if (t.type === 'gelir') acc.income += t.amount
          else acc.expense += t.amount
          return acc
        },
        { income: 0, expense: 0 }
      )
  }
}))
