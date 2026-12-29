import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { uid } from './format'
import { makeSale, syncCbms, syncOffline, updateSettings as applySettingsPatch } from './operations'
import type { SaleInput } from './operations'
import { buildSeed } from './seed'
import type { Invoice, Lang, Settings, VerticalId, WorkspaceState } from './types'
import { VERTICALS, type VerticalConfig } from './verticals'

const STORAGE_KEY = 'nepalbiz-os-workspace-v1'

export interface Toast {
  id: string
  message: string
  tone: 'success' | 'error' | 'info'
}

interface StoreValue {
  state: WorkspaceState | null
  vertical: VerticalConfig | null
  toasts: Toast[]
  toast: (message: string, tone?: Toast['tone']) => void
  dismissToast: (id: string) => void
  mutate: (fn: (state: WorkspaceState) => WorkspaceState, successMessage?: string) => WorkspaceState | null
  sale: (input: Omit<SaleInput, 'branchId' | 'offline'> & { branchId?: string }) => Invoice | null
  setOffline: (offline: boolean) => void
  syncCbmsNow: () => void
  setBranch: (branchId: string) => void
  setSettings: (patch: Partial<Settings>) => void
  toggleTheme: () => void
  setLang: (lang: Lang) => void
  startWorkspace: (verticalId: VerticalId, orgName?: string, branchName?: string) => void
  resetWorkspace: () => void
  clearWorkspace: () => void
}

const StoreContext = createContext<StoreValue | null>(null)

function loadState(): WorkspaceState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as WorkspaceState
    if (!parsed || parsed.version !== 1 || !VERTICALS[parsed.verticalId] || !Array.isArray(parsed.items)) return null
    return { ...parsed, offline: Boolean(parsed.offline) }
  } catch {
    return null
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorkspaceState | null>(() => loadState())
  const stateRef = useRef<WorkspaceState | null>(state)
  const [toasts, setToasts] = useState<Toast[]>([])

  const commit = useCallback((next: WorkspaceState | null) => {
    stateRef.current = next
    setState(next)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, tone: Toast['tone'] = 'success') => {
      const id = uid('toast')
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }])
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, 4200)
    },
    [],
  )

  useEffect(() => {
    if (!state) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Storage can be full or unavailable (private mode); the demo still works in memory.
    }
  }, [state])

  useEffect(() => {
    const theme = state?.settings.theme ?? 'light'
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [state?.settings.theme])

  const mutate = useCallback(
    (fn: (s: WorkspaceState) => WorkspaceState, successMessage?: string) => {
      const current = stateRef.current
      if (!current) return null
      try {
        const next = fn(current)
        commit(next)
        if (successMessage) toast(successMessage, 'success')
        return next
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Something went wrong.', 'error')
        return null
      }
    },
    [commit, toast],
  )

  const sale = useCallback(
    (input: Omit<SaleInput, 'branchId' | 'offline'> & { branchId?: string }) => {
      const current = stateRef.current
      if (!current) return null
      try {
        const branchId =
          input.branchId ?? (current.currentBranchId === 'all' ? current.branches[0].id : current.currentBranchId)
        const result = makeSale(current, { ...input, branchId, offline: current.offline })
        commit(result.state)
        return result.invoice
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Could not complete the sale.', 'error')
        return null
      }
    },
    [commit, toast],
  )

  const setOffline = useCallback(
    (offline: boolean) => {
      const current = stateRef.current
      if (!current) return
      const pending = current.invoices.filter((i) => i.pendingSync).length
      if (offline) {
        commit({ ...current, offline: true })
        toast('Offline mode on — sales are saved on this device.', 'info')
      } else {
        const next = syncOffline({ ...current, offline: false })
        commit(next)
        toast(pending > 0 ? `Back online — synced ${pending} queued invoice${pending > 1 ? 's' : ''}.` : 'Back online.', 'success')
      }
    },
    [commit, toast],
  )

  const syncCbmsNow = useCallback(() => {
    const current = stateRef.current
    if (!current) return
    const pending = current.invoices.filter((i) => !i.cbmsSynced).length
    if (pending === 0) {
      toast('All invoices are already synced with IRD CBMS.', 'info')
      return
    }
    commit(syncCbms(current))
    toast(`Synced ${pending} invoice${pending > 1 ? 's' : ''} to IRD CBMS (demo).`, 'success')
  }, [commit, toast])

  const setBranch = useCallback(
    (branchId: string) => {
      const current = stateRef.current
      if (!current) return
      commit({ ...current, currentBranchId: branchId })
    },
    [commit],
  )

  const setSettings = useCallback(
    (patch: Partial<Settings>) => {
      mutate((s) => applySettingsPatch(s, patch))
    },
    [mutate],
  )

  const toggleTheme = useCallback(() => {
    const current = stateRef.current
    if (!current) return
    const theme = current.settings.theme === 'dark' ? 'light' : 'dark'
    commit(applySettingsPatch(current, { theme }))
  }, [commit])

  const setLang = useCallback(
    (lang: Lang) => {
      mutate((s) => applySettingsPatch(s, { lang }))
    },
    [mutate],
  )

  const startWorkspace = useCallback(
    (verticalId: VerticalId, orgName?: string, branchName?: string) => {
      const next = buildSeed(verticalId, { orgName, branchName })
      commit(next)
      toast(`${VERTICALS[verticalId].name} workspace is ready.`, 'success')
    },
    [commit, toast],
  )

  const resetWorkspace = useCallback(() => {
    const current = stateRef.current
    if (!current) return
    const next = buildSeed(current.verticalId, {
      orgName: current.org.name,
      branchName: current.branches[0]?.name,
    })
    next.settings = { ...next.settings, theme: current.settings.theme, lang: current.settings.lang }
    commit(next)
    toast('Demo data reset.', 'success')
  }, [commit, toast])

  const clearWorkspace = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
    commit(null)
  }, [commit])

  const value = useMemo<StoreValue>(
    () => ({
      state,
      vertical: state ? VERTICALS[state.verticalId] : null,
      toasts,
      toast,
      dismissToast,
      mutate,
      sale,
      setOffline,
      syncCbmsNow,
      setBranch,
      setSettings,
      toggleTheme,
      setLang,
      startWorkspace,
      resetWorkspace,
      clearWorkspace,
    }),
    [
      state,
      toasts,
      toast,
      dismissToast,
      mutate,
      sale,
      setOffline,
      syncCbmsNow,
      setBranch,
      setSettings,
      toggleTheme,
      setLang,
      startWorkspace,
      resetWorkspace,
      clearWorkspace,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useWorkspace() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider')
  return ctx
}

export function useWorkspaceState() {
  const { state, vertical } = useWorkspace()
  if (!state || !vertical) throw new Error('No active workspace')
  return { state, vertical }
}
