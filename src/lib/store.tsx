import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  errorMessage,
  type AuthUser,
  type OrganizationMeta,
  type PaymentIntent,
  type SessionInfo,
  type WorkspacePayload,
} from './api'
import { makeSale, type SaleInput } from './operations'
import { buildSeed } from './seed'
import type {
  Booking,
  Customer,
  Expense,
  HeldOrder,
  Invoice,
  Item,
  Lang,
  PaymentMethod,
  Role,
  Room,
  Settings,
  TableDef,
  VerticalId,
  WorkspaceState,
} from './types'
import { VERTICALS, type VerticalConfig } from './verticals'

const CACHE_KEY = 'khatalaya-cache-v1'
const QUEUE_KEY = 'khatalaya-queue-v1'

export interface AdminSummary {
  stats: {
    organizations: number
    live: number
    demo: number
    suspended: number
    users: number
    invoices: number
    gmv: number
    signups7d: number
    demoExpired: number
  }
  byVertical: { verticalId: string; count: number }[]
  signupsByDay: { day: string; count: number }[]
  recentOrgs: AdminOrganization[]
}

export interface AdminOrganization {
  id: string
  name: string
  panVat: string
  verticalId: string
  isDemo: boolean
  createdAt: string
  suspendedAt: string | null
  members: number
  invoices: number
  gmv: number
  lastSale: string | null
}

export interface AdminUser {
  id: string
  name: string
  email: string
  createdAt: string
  isPlatformAdmin: boolean
  orgs: string
}

export interface AdminActivity {
  id: string
  at: string
  user: string
  action: string
  entity: string
  org: string
  orgId: string
}

export interface Toast {
  id: string
  message: string
  tone: 'success' | 'error' | 'info'
}

interface QueuedSale {
  clientUuid: string
  orgId: string
  createdAt: string
  sale: {
    clientUuid: string
    lines: { itemId: string; qty: number }[]
    discount: number
    discountType: 'percent' | 'amount'
    paymentMethod: PaymentMethod
    customerId?: string
    orderType?: string
    tableId?: string
    note?: string
    branchId?: string
    staffName?: string
  }
}

interface CachedSession {
  user: AuthUser
  organization: OrganizationMeta | null
  role: Role | null
  isDemo: boolean
  isAdmin?: boolean
  snapshot: WorkspaceState | null
  cachedAt: string
}

type StoreSaleInput = Omit<SaleInput, 'offline'> & { paymentRef?: string }

type SnapshotResponse = { snapshot: WorkspaceState }

interface StoreValue {
  authStatus: 'loading' | 'authenticated' | 'anonymous'
  user: AuthUser | null
  organization: OrganizationMeta | null
  role: Role | null
  isDemo: boolean
  isAdmin: boolean
  state: WorkspaceState | null
  vertical: VerticalConfig | null
  toasts: Toast[]
  pendingCount: number
  toast: (message: string, tone?: Toast['tone']) => void
  dismissToast: (id: string) => void
  login: (email: string, password: string) => Promise<void>
  signup: (name: string, email: string, password: string) => Promise<void>
  demoLogin: (vertical?: VerticalId) => Promise<void>
  acceptInvite: (token: string, password: string) => Promise<void>
  logout: () => Promise<void>
  createWorkspace: (vertical: VerticalId, orgName?: string, branchName?: string) => Promise<boolean>
  resetWorkspace: (vertical?: VerticalId) => Promise<boolean>
  refreshWorkspace: () => Promise<void>
  setBranch: (branchId: string) => void
  setOffline: (offline: boolean) => void
  toggleTheme: () => Promise<void>
  setLang: (lang: Lang) => Promise<void>
  setSettings: (patch: Partial<Settings>) => Promise<boolean>
  sale: (input: StoreSaleInput) => Promise<Invoice | null>
  createPaymentIntent: (amount: number, method: 'fonepay' | 'esewa' | 'khalti', branchId?: string) => Promise<PaymentIntent | null>
  simulatePaymentIntent: (id: string) => Promise<PaymentIntent | null>
  updateKds: (invoiceId: string, status: 'new' | 'preparing' | 'ready' | 'served') => Promise<boolean>
  recordReturn: (invoiceId: string, input: { lines: { itemId: string; qty: number }[]; restock?: boolean; reason?: string }) => Promise<boolean>
  holdOrder: (input: Omit<HeldOrder, 'id' | 'createdAt'>) => Promise<boolean>
  dropHeldOrder: (id: string) => Promise<boolean>
  updateTable: (id: string, status: TableDef['status']) => Promise<boolean>
  updateRoomStatus: (id: string, status: Room['status']) => Promise<boolean>
  addBooking: (input: Omit<Booking, 'id' | 'status'> & { status?: Booking['status'] }) => Promise<boolean>
  setBookingStatus: (id: string, status: Booking['status']) => Promise<boolean>
  adjustStock: (refId: string, delta: number, type: 'adjustment' | 'waste', note?: string) => Promise<boolean>
  receivePurchase: (input: {
    supplierId: string
    lines: { refId: string; name?: string; qty: number; cost: number }[]
    paymentStatus: 'paid' | 'credit'
    branchId?: string
  }) => Promise<{ number: string } | null>
  paySupplier: (id: string, amount: number, method: 'cash' | 'bank' | 'fonepay') => Promise<boolean>
  addItem: (input: Partial<Item> & { name: string; category: string; kind: Item['kind']; price: number; cost: number }) => Promise<boolean>
  updateItem: (id: string, input: Partial<Item>) => Promise<boolean>
  deleteItem: (id: string) => Promise<boolean>
  addCustomer: (input: { name: string; phone: string; email?: string; address?: string; creditLimit?: number; tags?: string[] }) => Promise<boolean>
  recordCreditPayment: (customerId: string, amount: number, method: 'cash' | 'fonepay' | 'bank') => Promise<boolean>
  sendReminder: (customerId: string) => Promise<boolean>
  renewMembership: (customerId: string, days?: number) => Promise<boolean>
  addStaff: (input: { name: string; role: string; phone: string; salary: number; shift: 'Morning' | 'Evening' | 'Full day'; branchId?: string }) => Promise<boolean>
  toggleAttendance: (staffId: string) => Promise<boolean>
  addLeave: (input: { staffId: string; type: 'sick' | 'annual' | 'unpaid' | 'other'; startDate: string; endDate: string; reason?: string }) => Promise<boolean>
  setLeaveStatus: (id: string, status: 'approved' | 'rejected' | 'pending') => Promise<boolean>
  runPayroll: (month: string, workingDays?: number, prorate?: boolean) => Promise<{ count: number; totalNet: number; totalCost: number } | null>
  addExpense: (input: { category: string; description: string; amount: number; paymentMethod: Expense['paymentMethod']; branchId?: string }) => Promise<boolean>
  syncCbmsNow: () => Promise<void>
  saveOrg: (input: { name?: string; panVat?: string; phone?: string; email?: string; address?: string }) => Promise<boolean>
  addBranch: (input: { name: string; address?: string; phone?: string }) => Promise<boolean>
}

function syncThemeClass(theme?: string) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

const StoreContext = createContext<StoreValue | null>(null)

function readCache(): CachedSession | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedSession
    if (!parsed?.user || !parsed.snapshot) return null
    return parsed
  } catch {
    return null
  }
}

function readQueue(): QueuedSale[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as QueuedSale[]) : []
  } catch {
    return []
  }
}

function writeQueue(queue: QueuedSale[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {
    // storage unavailable — queue stays in memory
  }
}

function clientUuid() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `sale-${crypto.randomUUID()}`
  return `sale-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [authStatus, setAuthStatus] = useState<'loading' | 'authenticated' | 'anonymous'>('loading')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [organization, setOrganization] = useState<OrganizationMeta | null>(null)
  const [role, setRole] = useState<Role | null>(null)
  const [isDemo, setIsDemo] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [state, setState] = useState<WorkspaceState | null>(null)
  const [queue, setQueue] = useState<QueuedSale[]>(() => readQueue())
  const [toasts, setToasts] = useState<Toast[]>([])

  const stateRef = useRef<WorkspaceState | null>(null)
  const queueRef = useRef<QueuedSale[]>(queue)
  const orgRef = useRef<OrganizationMeta | null>(null)
  const roleRef = useRef<Role | null>(null)
  const userRef = useRef<AuthUser | null>(null)
  const syncingRef = useRef(false)
  const bootedRef = useRef(false)
  const syncRef = useRef<() => Promise<void>>(async () => {})
  const navigateRef = useRef<((path: string) => void) | null>(null)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4600)
  }, [])

  const setQueueBoth = useCallback((next: QueuedSale[]) => {
    queueRef.current = next
    setQueue(next)
    writeQueue(next)
  }, [])

  const setSession = useCallback((session: { user: AuthUser | null; organization: OrganizationMeta | null; role: Role | null; isDemo: boolean; isAdmin?: boolean }) => {
    userRef.current = session.user
    orgRef.current = session.organization
    roleRef.current = session.role
    setUser(session.user)
    setOrganization(session.organization)
    setRole(session.role)
    setIsDemo(session.isDemo)
    setIsAdmin(Boolean(session.isAdmin && session.user))
  }, [])

  const applySnapshot = useCallback(
    (snapshot: WorkspaceState, opts: { preserveLocal?: boolean; offline?: boolean } = {}) => {
      const prev = stateRef.current
      const preserveLocal = opts.preserveLocal ?? true
      const currentBranchId =
        preserveLocal && prev?.currentBranchId && (prev.currentBranchId === 'all' || snapshot.branches.some((b) => b.id === prev.currentBranchId))
          ? prev.currentBranchId
          : 'all'
      const next: WorkspaceState = {
        ...snapshot,
        leaveRequests: snapshot.leaveRequests ?? [],
        payslips: snapshot.payslips ?? [],
        creditNotes: snapshot.creditNotes ?? [],
        supplierPayments: snapshot.supplierPayments ?? [],
        currentBranchId,
        offline: opts.offline ?? (preserveLocal ? prev?.offline ?? false : false),
      }
      stateRef.current = next
      syncThemeClass(next.settings.theme)
      setState(next)
    },
    [],
  )

  const commitLocal = useCallback((next: WorkspaceState) => {
    stateRef.current = next
    syncThemeClass(next.settings.theme)
    setState(next)
  }, [])

  // Apply the workspace theme to the document root so every page and portal inherits dark tokens.
  useEffect(() => {
    const root = document.documentElement
    if (state?.settings.theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
  }, [state?.settings.theme])

  // Persist a local cache for offline boot and fast resume.
  useEffect(() => {
    if (!user || !state) return
    try {
      const payload: CachedSession = {
        user,
        organization,
        role,
        isDemo,
        isAdmin,
        snapshot: { ...state, offline: false },
        cachedAt: new Date().toISOString(),
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify(payload))
    } catch {
      // cache is best-effort
    }
  }, [user, organization, role, isDemo, isAdmin, state])

  const clearLocalSession = useCallback(() => {
    stateRef.current = null
    syncThemeClass()
    setState(null)
    setQueueBoth([])
    setSession({ user: null, organization: null, role: null, isDemo: false })
    setAuthStatus('anonymous')
    try {
      localStorage.removeItem(CACHE_KEY)
    } catch {
      // ignore
    }
  }, [setQueueBoth, setSession])

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        clearLocalSession()
        toast('Your session expired. Please sign in again.', 'info')
        return
      }
      toast(errorMessage(err), 'error')
    },
    [clearLocalSession, toast],
  )

  const applyWorkspacePayload = useCallback(
    (payload: WorkspacePayload, opts: { preserveLocal?: boolean; offline?: boolean } = {}) => {
      if (payload.organization !== undefined) {
        orgRef.current = payload.organization
        setOrganization(payload.organization)
      }
      if (payload.role !== undefined) {
        roleRef.current = payload.role
        setRole(payload.role)
      }
      if (payload.isDemo !== undefined) setIsDemo(payload.isDemo)
      applySnapshot(payload.snapshot, opts)
    },
    [applySnapshot],
  )

  const runApi = useCallback(
    async <T extends SnapshotResponse>(
      fn: () => Promise<T>,
      successMessage?: string,
    ): Promise<T | null> => {
      const current = stateRef.current
      if (!current) return null
      if (current.offline || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
        toast('This action needs a connection. Sales can still be recorded offline.', 'info')
        return null
      }
      try {
        const result = await fn()
        applySnapshot(result.snapshot)
        if (successMessage) toast(successMessage, 'success')
        return result
      } catch (err) {
        handleApiError(err)
        return null
      }
    },
    [applySnapshot, handleApiError, toast],
  )

  const syncQueueInternal = useCallback(async () => {
    const org = orgRef.current
    if (!org || syncingRef.current) return
    const pending = queueRef.current.filter((q) => q.orgId === org.id)
    if (pending.length === 0) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return
    syncingRef.current = true
    try {
      const res = await apiPost<SnapshotResponse & { results: Array<{ clientUuid: string | null; ok: boolean; error?: string }> }>(
        '/sales/sync',
        { sales: pending.map((q) => q.sale) },
      )
      const syncedIds = new Set(res.results.filter((r) => r.ok && r.clientUuid).map((r) => r.clientUuid as string))
      const failed = res.results.filter((r) => !r.ok)
      setQueueBoth(queueRef.current.filter((q) => !(q.orgId === org.id && syncedIds.has(q.clientUuid))))
      applySnapshot(res.snapshot)
      if (failed.length > 0) {
        toast(`${syncedIds.size} sale(s) synced. ${failed.length} failed: ${failed[0].error ?? 'Please review.'}`, 'error')
      } else if (syncedIds.size > 0) {
        toast(`Synced ${syncedIds.size} offline sale${syncedIds.size === 1 ? '' : 's'}.`, 'success')
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) handleApiError(err)
      else toast(errorMessage(err), 'error')
    } finally {
      syncingRef.current = false
    }
  }, [applySnapshot, handleApiError, setQueueBoth, toast])

  syncRef.current = syncQueueInternal

  const loadWorkspaceForSession = useCallback(
    async (sessionOrg: OrganizationMeta | null) => {
      if (!sessionOrg) {
        stateRef.current = null
        setState(null)
        return
      }
      try {
        const payload = await apiGet<WorkspacePayload>('/workspace')
        applyWorkspacePayload(payload, { preserveLocal: false, offline: false })
        void syncRef.current()
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          stateRef.current = null
          setState(null)
        } else {
          throw err
        }
      }
    },
    [applyWorkspacePayload],
  )

  useEffect(() => {
    if (bootedRef.current) return
    bootedRef.current = true
    ;(async () => {
      try {
        const me = await apiGet<SessionInfo>('/auth/me')
        if (!me.user) {
          setAuthStatus('anonymous')
          return
        }
        setSession({
          user: me.user,
          organization: me.organization,
          role: me.role,
          isDemo: Boolean(me.organization?.isDemo ?? me.isDemo),
          isAdmin: me.isAdmin,
        })
        await loadWorkspaceForSession(me.organization)
        setAuthStatus('authenticated')
      } catch (err) {
        const cache = readCache()
        if (err instanceof ApiError && err.status === 0 && cache?.user && cache.snapshot) {
          setSession({
            user: cache.user,
            organization: cache.organization,
            role: cache.role,
            isDemo: cache.isDemo,
            isAdmin: cache.isAdmin,
          })
          applySnapshot(cache.snapshot, { preserveLocal: false, offline: true })
          setAuthStatus('authenticated')
          toast('You are offline — showing the cached workspace. Sales will sync when you reconnect.', 'info')
        } else {
          setAuthStatus('anonymous')
        }
      }
    })()
  }, [applySnapshot, loadWorkspaceForSession, setSession, toast])

  useEffect(() => {
    const onOffline = () => {
      const current = stateRef.current
      if (current && !current.offline) {
        commitLocal({ ...current, offline: true })
        toast('Connection lost — offline mode enabled. Cash and credit sales are saved locally.', 'info')
      }
    }
    const onOnline = () => {
      const current = stateRef.current
      if (!current) return
      if (current.offline) {
        commitLocal({ ...current, offline: false })
      }
      void syncRef.current()
    }
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => {
      window.removeEventListener('offline', onOffline)
      window.removeEventListener('online', onOnline)
    }
  }, [commitLocal, toast])

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiPost<SessionInfo>('/auth/login', { email, password })
      if (!res.user) throw new ApiError(500, 'LOGIN_FAILED', 'Could not sign in.')
      setSession({
        user: res.user,
        organization: res.organization,
        role: res.role,
        isDemo: Boolean(res.organization?.isDemo),
        isAdmin: res.isAdmin,
      })
      await loadWorkspaceForSession(res.organization)
      setAuthStatus('authenticated')
    },
    [loadWorkspaceForSession, setSession],
  )

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const res = await apiPost<SessionInfo>('/auth/signup', { name, email, password })
    if (!res.user) throw new ApiError(500, 'SIGNUP_FAILED', 'Could not create account.')
    setSession({ user: res.user, organization: null, role: null, isDemo: false, isAdmin: res.isAdmin })
    stateRef.current = null
    setState(null)
    setAuthStatus('authenticated')
  }, [setSession])

  const demoLogin = useCallback(
    async (vertical?: VerticalId) => {
      const res = await apiPost<SessionInfo>('/auth/demo', vertical ? { vertical } : {})
      if (!res.user || !res.organization) throw new ApiError(500, 'DEMO_FAILED', 'Could not start the demo.')
      setSession({
        user: res.user,
        organization: res.organization,
        role: res.role ?? 'owner',
        isDemo: true,
        isAdmin: res.isAdmin,
      })
      await loadWorkspaceForSession(res.organization)
      setAuthStatus('authenticated')
    },
    [loadWorkspaceForSession, setSession],
  )

  const acceptInvite = useCallback(
    async (token: string, password: string) => {
      const res = await apiPost<SessionInfo>('/auth/accept-invite', { token, password })
      if (!res.user) throw new ApiError(500, 'INVITE_FAILED', 'Could not accept the invite.')
      setSession({
        user: res.user,
        organization: res.organization,
        role: res.role,
        isDemo: Boolean(res.organization?.isDemo),
        isAdmin: res.isAdmin,
      })
      await loadWorkspaceForSession(res.organization)
      setAuthStatus('authenticated')
    },
    [loadWorkspaceForSession, setSession],
  )

  const logout = useCallback(async () => {
    try {
      await apiPost('/auth/logout')
    } catch {
      // local logout still happens
    }
    clearLocalSession()
  }, [clearLocalSession])

  const createWorkspace = useCallback(
    async (vertical: VerticalId, orgName?: string, branchName?: string) => {
      try {
        const payload = await apiPost<WorkspacePayload>('/workspace', { vertical, orgName, branchName })
        applyWorkspacePayload(payload, { preserveLocal: false, offline: false })
        return true
      } catch (err) {
        handleApiError(err)
        return false
      }
    },
    [applyWorkspacePayload, handleApiError],
  )

  const resetWorkspace = useCallback(
    async (vertical?: VerticalId) => {
      try {
        const payload = await apiPost<WorkspacePayload>('/workspace/reset', vertical ? { vertical } : {})
        applyWorkspacePayload(payload, { preserveLocal: false, offline: false })
        toast('Workspace reset to fresh demo data.', 'success')
        return true
      } catch (err) {
        handleApiError(err)
        return false
      }
    },
    [applyWorkspacePayload, handleApiError, toast],
  )

  const refreshWorkspace = useCallback(async () => {
    const org = orgRef.current
    if (!org) return
    try {
      const payload = await apiGet<WorkspacePayload>('/workspace')
      applyWorkspacePayload(payload)
    } catch (err) {
      handleApiError(err)
    }
  }, [applyWorkspacePayload, handleApiError])

  const setBranch = useCallback(
    (branchId: string) => {
      const current = stateRef.current
      if (!current) return
      commitLocal({ ...current, currentBranchId: branchId })
    },
    [commitLocal],
  )

  const setOffline = useCallback(
    (offline: boolean) => {
      const current = stateRef.current
      if (!current) return
      if (offline) {
        commitLocal({ ...current, offline: true })
        toast('Offline mode on — cash and credit sales are saved locally and sync when you reconnect.', 'info')
      } else {
        commitLocal({ ...current, offline: false })
        const pending = queueRef.current.filter((q) => q.orgId === orgRef.current?.id)
        if (pending.length > 0) {
          void syncRef.current()
        } else {
          toast('Back online.', 'success')
        }
      }
    },
    [commitLocal, toast],
  )

  const toggleTheme = useCallback(async () => {
    const current = stateRef.current
    if (!current) return
    const theme = current.settings.theme === 'dark' ? 'light' : 'dark'
    commitLocal({ ...current, settings: { ...current.settings, theme } })
    if (current.offline) return
    try {
      const res = await apiPatch<SnapshotResponse>('/workspace/settings', { theme })
      applySnapshot(res.snapshot)
    } catch {
      // keep local preference if offline
    }
  }, [applySnapshot, commitLocal])

  const setLang = useCallback(
    async (lang: Lang) => {
      const current = stateRef.current
      if (!current) return
      commitLocal({ ...current, settings: { ...current.settings, lang } })
      if (current.offline) return
      try {
        const res = await apiPatch<SnapshotResponse>('/workspace/settings', { lang })
        applySnapshot(res.snapshot)
      } catch {
        // keep local preference
      }
    },
    [applySnapshot, commitLocal],
  )

  const setSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const res = await runApi(() => apiPatch<SnapshotResponse>('/workspace/settings', patch))
      return Boolean(res)
    },
    [runApi],
  )

  const sale = useCallback(
    async (input: StoreSaleInput): Promise<Invoice | null> => {
      const current = stateRef.current
      if (!current) return null
      const offlineNow = current.offline || (typeof navigator !== 'undefined' && navigator.onLine === false)
      const branchId = input.branchId ?? (current.currentBranchId === 'all' ? current.branches[0].id : current.currentBranchId)
      if (offlineNow) {
        if (input.tenders && input.tenders.length > 1) {
          toast('Split payments need a connection. Use a single method offline.', 'error')
          return null
        }
        if (!['cash', 'credit'].includes(input.paymentMethod)) {
          toast('Digital payments need a connection. Use cash or credit while offline.', 'error')
          return null
        }
        try {
          const uuid = clientUuid()
          const staffName = input.staffName ?? userRef.current?.name
          const { state: nextState, invoice } = makeSale({ ...current, offline: true }, {
            ...input,
            branchId,
            offline: true,
            staffName,
          })
          commitLocal({ ...nextState, offline: true })
          const org = orgRef.current
          if (org) {
            const queued: QueuedSale = {
              clientUuid: uuid,
              orgId: org.id,
              createdAt: new Date().toISOString(),
              sale: {
                clientUuid: uuid,
                lines: input.lines.map((l) => ({ itemId: l.itemId, qty: l.qty })),
                discount: input.discount,
                discountType: input.discountType,
                paymentMethod: input.paymentMethod,
                customerId: input.customerId,
                orderType: input.orderType,
                tableId: input.tableId,
                note: input.note,
                branchId,
                staffName,
              },
            }
            setQueueBoth([...queueRef.current, queued])
          }
          return invoice
        } catch (err) {
          toast(errorMessage(err), 'error')
          return null
        }
      }
      try {
        const res = await apiPost<SnapshotResponse & { invoice: Invoice }>('/sales', {
          lines: input.lines.map((l) => ({ itemId: l.itemId, qty: l.qty })),
          discount: input.discount,
          discountType: input.discountType,
          paymentMethod: input.paymentMethod,
          tenders: input.tenders,
          customerId: input.customerId,
          orderType: input.orderType,
          tableId: input.tableId,
          note: input.note,
          branchId,
          staffName: input.staffName ?? userRef.current?.name,
          paymentRef: input.paymentRef,
        })
        applySnapshot(res.snapshot)
        return res.invoice
      } catch (err) {
        handleApiError(err)
        return null
      }
    },
    [applySnapshot, commitLocal, handleApiError, setQueueBoth, toast],
  )

  const createPaymentIntent = useCallback(
    async (amount: number, method: 'fonepay' | 'esewa' | 'khalti', branchId?: string) => {
      try {
        const res = await apiPost<{ intent: PaymentIntent }>('/payment-intents', { amount, method, branchId })
        return res.intent
      } catch (err) {
        handleApiError(err)
        return null
      }
    },
    [handleApiError],
  )

  const simulatePaymentIntent = useCallback(
    async (id: string) => {
      try {
        const res = await apiPost<{ intent: PaymentIntent }>(`/payment-intents/${id}/simulate`)
        return res.intent
      } catch (err) {
        handleApiError(err)
        return null
      }
    },
    [handleApiError],
  )

  const updateKds = useCallback(
    async (invoiceId: string, status: 'new' | 'preparing' | 'ready' | 'served') => {
      const res = await runApi(() => apiPatch<SnapshotResponse>(`/invoices/${invoiceId}/kds`, { status }))
      return Boolean(res)
    },
    [runApi],
  )

  const recordReturn = useCallback(
    async (invoiceId: string, input: { lines: { itemId: string; qty: number }[]; restock?: boolean; reason?: string }) => {
      const res = await runApi(() => apiPost<SnapshotResponse & { creditNote: { number: string } }>(`/invoices/${invoiceId}/returns`, input))
      if (res) toast(`Credit note ${res.creditNote.number} recorded.`, 'success')
      return Boolean(res)
    },
    [runApi, toast],
  )

  const holdOrder = useCallback(
    async (input: Omit<HeldOrder, 'id' | 'createdAt'>) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/held-orders', input), 'Order held.')
      return Boolean(res)
    },
    [runApi],
  )

  const dropHeldOrder = useCallback(
    async (id: string) => {
      const res = await runApi(() => apiDelete<SnapshotResponse>(`/held-orders/${id}`))
      return Boolean(res)
    },
    [runApi],
  )

  const updateTable = useCallback(
    async (id: string, status: TableDef['status']) => {
      const res = await runApi(() => apiPatch<SnapshotResponse>(`/tables/${id}`, { status }))
      return Boolean(res)
    },
    [runApi],
  )

  const updateRoomStatus = useCallback(
    async (id: string, status: Room['status']) => {
      const res = await runApi(() => apiPatch<SnapshotResponse>(`/rooms/${id}`, { status }))
      return Boolean(res)
    },
    [runApi],
  )

  const addBooking = useCallback(
    async (input: Omit<Booking, 'id' | 'status'> & { status?: Booking['status'] }) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/bookings', input), `Booked ${input.customerName}.`)
      return Boolean(res)
    },
    [runApi],
  )

  const setBookingStatus = useCallback(
    async (id: string, status: Booking['status']) => {
      const res = await runApi(() => apiPatch<SnapshotResponse>(`/bookings/${id}/status`, { status }))
      return Boolean(res)
    },
    [runApi],
  )

  const adjustStock = useCallback(
    async (refId: string, delta: number, type: 'adjustment' | 'waste', note?: string) => {
      const res = await runApi(() => apiPost<SnapshotResponse>(`/inventory/${refId}/adjust`, { delta, type, note }), 'Stock updated.')
      return Boolean(res)
    },
    [runApi],
  )

  const receivePurchase = useCallback(
    async (input: {
      supplierId: string
      lines: { refId: string; name?: string; qty: number; cost: number }[]
      paymentStatus: 'paid' | 'credit'
      branchId?: string
    }) => {
      const res = await runApi(() =>
        apiPost<SnapshotResponse & { purchase: { purchaseId: string; number: string } }>('/purchases', {
          supplierId: input.supplierId,
          lines: input.lines.map((l) => ({ refId: l.refId, qty: l.qty, cost: l.cost })),
          paymentStatus: input.paymentStatus,
          branchId: input.branchId,
        }),
      )
      return res ? { number: res.purchase.number } : null
    },
    [runApi],
  )

  const paySupplier = useCallback(
    async (id: string, amount: number, method: 'cash' | 'bank' | 'fonepay') => {
      const res = await runApi(() => apiPost<SnapshotResponse>(`/suppliers/${id}/pay`, { amount, method }), 'Supplier payment recorded.')
      return Boolean(res)
    },
    [runApi],
  )

  const addItem = useCallback(
    async (input: Partial<Item> & { name: string; category: string; kind: Item['kind']; price: number; cost: number }) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/items', input), `${input.name} added to the catalogue.`)
      return Boolean(res)
    },
    [runApi],
  )

  const updateItem = useCallback(
    async (id: string, input: Partial<Item>) => {
      const res = await runApi(() => apiPatch<SnapshotResponse>(`/items/${id}`, input), 'Catalogue item updated.')
      return Boolean(res)
    },
    [runApi],
  )

  const deleteItem = useCallback(
    async (id: string) => {
      const res = await runApi(() => apiDelete<SnapshotResponse>(`/items/${id}`), 'Item archived.')
      return Boolean(res)
    },
    [runApi],
  )

  const addCustomer = useCallback(
    async (input: { name: string; phone: string; email?: string; address?: string; creditLimit?: number; tags?: string[] }) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/customers', input), `${input.name} added.`)
      return Boolean(res)
    },
    [runApi],
  )

  const recordCreditPayment = useCallback(
    async (customerId: string, amount: number, method: 'cash' | 'fonepay' | 'bank') => {
      const res = await runApi(() => apiPost<SnapshotResponse>(`/customers/${customerId}/payments`, { amount, method }), 'Payment received.')
      return Boolean(res)
    },
    [runApi],
  )

  const sendReminder = useCallback(
    async (customerId: string) => {
      const res = await runApi(() => apiPost<SnapshotResponse & { reminder?: { channel: string | null; delivery: string | null } }>(`/customers/${customerId}/reminders`))
      if (res) {
        const via = res.reminder?.channel === 'email' ? 'Email reminder logged' : res.reminder?.channel ? `${res.reminder.channel === 'sms' ? 'SMS' : 'WhatsApp'} reminder queued` : 'Reminder saved (no email or phone on file)'
        toast(via + '.', res.reminder?.channel ? 'success' : 'info')
      }
      return Boolean(res)
      return Boolean(res)
    },
    [runApi],
  )

  const renewMembership = useCallback(
    async (customerId: string, days = 30) => {
      const res = await runApi(() => apiPost<SnapshotResponse>(`/customers/${customerId}/membership/renew`, { days }), `Membership renewed for ${days} days.`)
      return Boolean(res)
    },
    [runApi],
  )

  const addStaff = useCallback(
    async (input: { name: string; role: string; phone: string; salary: number; shift: 'Morning' | 'Evening' | 'Full day'; branchId?: string }) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/staff', input), `${input.name} added to the team.`)
      return Boolean(res)
    },
    [runApi],
  )

  const toggleAttendance = useCallback(
    async (staffId: string) => {
      const res = await runApi(() => apiPost<SnapshotResponse>(`/staff/${staffId}/attendance/toggle`))
      return Boolean(res)
    },
    [runApi],
  )

  const addLeave = useCallback(
    async (input: { staffId: string; type: 'sick' | 'annual' | 'unpaid' | 'other'; startDate: string; endDate: string; reason?: string }) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/staff/leave', input), 'Leave request recorded.')
      return Boolean(res)
    },
    [runApi],
  )

  const setLeaveStatus = useCallback(
    async (id: string, status: 'approved' | 'rejected' | 'pending') => {
      const res = await runApi(() => apiPatch<SnapshotResponse>(`/staff/leave/${id}`, { status }))
      if (res && status !== 'pending') toast(`Leave ${status}.`, 'success')
      return Boolean(res)
    },
    [runApi, toast],
  )

  const runPayroll = useCallback(
    async (month: string, workingDays = 26, prorate = false) => {
      const res = await runApi(() => apiPost<SnapshotResponse & { payroll: { count: number; totalNet: number; totalCost: number } }>('/staff/payroll/run', { month, workingDays, prorate }))
      if (res) toast(`Payroll saved for ${month}: ${res.payroll.count} payslips, ${res.payroll.totalNet.toLocaleString('en-IN')} net.`, 'success')
      return res ? res.payroll : null
    },
    [runApi, toast],
  )

  const addExpense = useCallback(
    async (input: { category: string; description: string; amount: number; paymentMethod: Expense['paymentMethod']; branchId?: string }) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/expenses', input), 'Expense recorded.')
      return Boolean(res)
    },
    [runApi],
  )

  const syncCbmsNow = useCallback(async () => {
    const res = await runApi(() => apiPost<SnapshotResponse & { syncedCount: number }>('/workspace/cbms/sync'))
    if (res) {
      toast(
        res.syncedCount > 0 ? `Synced ${res.syncedCount} invoice${res.syncedCount === 1 ? '' : 's'} to IRD CBMS.` : 'All invoices are already synced with IRD CBMS.',
        res.syncedCount > 0 ? 'success' : 'info',
      )
    }
  }, [runApi, toast])

  const saveOrg = useCallback(
    async (input: { name?: string; panVat?: string; phone?: string; email?: string; address?: string }) => {
      const res = await runApi(() => apiPatch<SnapshotResponse>('/workspace/organization', input), 'Business profile saved.')
      return Boolean(res)
    },
    [runApi],
  )

  const addBranch = useCallback(
    async (input: { name: string; address?: string; phone?: string }) => {
      const res = await runApi(() => apiPost<SnapshotResponse>('/workspace/branches', input), `${input.name} added as a branch.`)
      return Boolean(res)
    },
    [runApi],
  )

  const value = useMemo<StoreValue>(
    () => ({
      authStatus,
      user,
      organization,
      role,
      isDemo,
      isAdmin,
      state,
      vertical: state ? VERTICALS[state.verticalId] : null,
      toasts,
      pendingCount: state && organization ? queue.filter((q) => q.orgId === organization.id).length : 0,
      toast,
      dismissToast,
      login,
      signup,
      demoLogin,
      acceptInvite,
      logout,
      createWorkspace,
      resetWorkspace,
      refreshWorkspace,
      setBranch,
      setOffline,
      toggleTheme,
      setLang,
      setSettings,
      sale,
      createPaymentIntent,
      simulatePaymentIntent,
      updateKds,
      recordReturn,
      holdOrder,
      dropHeldOrder,
      updateTable,
      updateRoomStatus,
      addBooking,
      setBookingStatus,
      adjustStock,
      receivePurchase,
      paySupplier,
      addItem,
      updateItem,
      deleteItem,
      addCustomer,
      recordCreditPayment,
      sendReminder,
      renewMembership,
      addStaff,
      toggleAttendance,
      addLeave,
      setLeaveStatus,
      runPayroll,
      addExpense,
      syncCbmsNow,
      saveOrg,
      addBranch,
    }),
    [
      authStatus, user, organization, role, isDemo, isAdmin, state, toasts, queue, toast, dismissToast, login, signup, demoLogin, acceptInvite, logout,
      createWorkspace, resetWorkspace, refreshWorkspace, setBranch, setOffline, toggleTheme, setLang, setSettings, sale,
      createPaymentIntent, simulatePaymentIntent, updateKds, recordReturn, holdOrder, dropHeldOrder, updateTable, updateRoomStatus, addBooking,
      setBookingStatus, adjustStock, receivePurchase, paySupplier, addItem, updateItem, deleteItem, addCustomer,
      recordCreditPayment, sendReminder, renewMembership, addStaff, toggleAttendance, addLeave, setLeaveStatus, runPayroll, addExpense, syncCbmsNow, saveOrg, addBranch,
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

export { buildSeed }
