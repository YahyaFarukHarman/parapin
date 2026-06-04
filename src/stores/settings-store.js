import { create } from 'zustand'

import { OPENROUTER_DEFAULT } from '@/lib/ai'
import db from '@/lib/db'

function currentMonthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const DEFAULTS = {
  username: '',
  monthlyBudget: 0,
  currency: 'TL',
  categories: null,
  budgets: {},
  apiKey: '',
  aiBaseUrl: OPENROUTER_DEFAULT,
  aiModel: 'google/gemini-2.5-flash-lite'
}

function serialize(state) {
  return {
    username: state.username,
    monthlyBudget: state.monthlyBudget,
    currency: state.currency,
    categories: state.categories,
    budgets: state.budgets,
    apiKey: state.apiKey,
    aiBaseUrl: state.aiBaseUrl,
    aiModel: state.aiModel
  }
}

export const useSettingsStore = create((set, get) => ({
  username: DEFAULTS.username,
  monthlyBudget: DEFAULTS.monthlyBudget,
  currency: DEFAULTS.currency,
  categories: null,
  budgets: {},
  apiKey: DEFAULTS.apiKey,
  aiBaseUrl: DEFAULTS.aiBaseUrl,
  aiModel: DEFAULTS.aiModel,
  loaded: false,

  loadSettings: async () => {
    const settings = await db.settings.get('preferences')
    if (settings) {
      const budgets = settings.budgets || {}
      const key = currentMonthKey()
      if (!budgets[key] && settings.monthlyBudget) {
        budgets[key] = settings.monthlyBudget
      }
      set({
        username: settings.username ?? DEFAULTS.username,
        monthlyBudget: budgets[key] ?? settings.monthlyBudget ?? DEFAULTS.monthlyBudget,
        currency: settings.currency ?? DEFAULTS.currency,
        categories: settings.categories ?? null,
        budgets,
        apiKey: settings.apiKey ?? DEFAULTS.apiKey,
        aiBaseUrl: settings.aiBaseUrl ?? DEFAULTS.aiBaseUrl,
        aiModel: settings.aiModel ?? DEFAULTS.aiModel,
        loaded: true
      })
    } else {
      set({ loaded: true })
    }
  },

  updateSettings: async (updates) => {
    const current = get()
    const data = { ...serialize(current), ...updates }
    await db.settings.put({ key: 'preferences', ...data })
    set(updates)
  },

  setUsername: async (name) => {
    await get().updateSettings({ username: name })
  },

  setMonthlyBudget: async (amount) => {
    const key = currentMonthKey()
    const budgets = { ...get().budgets, [key]: amount }
    await get().updateSettings({ budgets, monthlyBudget: amount })
  },

  setApiKey: async (key) => {
    await get().updateSettings({ apiKey: key })
  },

  setAiBaseUrl: async (url) => {
    await get().updateSettings({ aiBaseUrl: url })
  },

  setAiModel: async (model) => {
    await get().updateSettings({ aiModel: model })
  }
}))
