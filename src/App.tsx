import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowLeft, Lock } from 'lucide-react'
import AppLayout from './components/AppLayout'
import { ErrorBoundary } from './components/ErrorBoundary'
import { LogoMark } from './components/Logo'
import { Button, ToastViewport } from './components/ui'
import { can, ROLE_LABELS, type Area } from './lib/permissions'
import { WorkspaceProvider, useWorkspace } from './lib/store'
import Accounting from './pages/Accounting'
import Admin from './pages/Admin'
import Catalogue from './pages/Catalogue'
import Customers from './pages/Customers'
import Dashboard from './pages/Dashboard'
import Inventory from './pages/Inventory'
import ForgotPassword from './pages/ForgotPassword'
import Invite from './pages/Invite'
import Landing from './pages/Landing'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import Onboarding from './pages/Onboarding'
import Operations from './pages/Operations'
import PosPage from './pages/Pos'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import Signup from './pages/Signup'
import Staff from './pages/Staff'

function Splash() {
  const bars = [16, 28, 20, 36, 24, 32]
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-[#07090e] text-[#f5f2e9]">
      <div className="splash-glow pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="relative flex flex-col items-center gap-6">
        <div className="flex items-center gap-3">
          <LogoMark tone="sidebar" className="size-10" />
          <span className="font-display text-[1.75rem] font-medium tracking-[-0.025em] text-[#f5f2e9]">Khatalaya</span>
        </div>
        <div className="flex h-10 items-end gap-1.5" aria-hidden="true">
          {bars.map((h, i) => (
            <span
              key={i}
              className="splash-bar w-1.5 rounded-full bg-[#f3b84a]"
              style={{ height: h, animationDelay: `${i * 110}ms` }}
            />
          ))}
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/40">Opening your ledger</div>
      </div>
    </div>
  )
}

function ProtectedApp() {
  const { authStatus, state } = useWorkspace()
  const location = useLocation()
  if (authStatus === 'loading') return <Splash />
  if (authStatus === 'anonymous') {
    const next = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  if (!state) return <Navigate to="/start" replace />
  return <AppLayout />
}

function ProtectedStart() {
  const { authStatus, state } = useWorkspace()
  if (authStatus === 'loading') return <Splash />
  if (authStatus === 'anonymous') return <Navigate to="/signup" replace />
  // If a signed-in user already has a workspace and lands here without intent to switch demo,
  // let Onboarding show the resume banner.
  return <Onboarding key={state?.verticalId ?? 'none'} />
}

function RequireArea({ area, children }: { area: Area | Area[]; children: ReactNode }) {
  const { role } = useWorkspace()
  const areas = Array.isArray(area) ? area : [area]
  if (!areas.some((a) => can(role, a))) return <AccessDenied />
  return <>{children}</>
}

function AccessDenied() {
  const { role, vertical } = useWorkspace()
  return (
    <div className="mx-auto flex max-w-lg flex-col items-start rounded-[16px] border border-line bg-surface p-8">
      <span className="grid size-10 place-items-center rounded-[10px] border border-line bg-surface-2 text-ink-soft">
        <Lock className="size-4" />
      </span>
      <div className="eyebrow mt-5">Access restricted</div>
      <h1 className="mt-2 font-display text-[2rem] leading-tight text-ink">This section is not part of your role.</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">
        You are signed in as <span className="font-medium text-ink-soft">{role ? ROLE_LABELS[role] : 'a team member'}</span>
        {vertical ? ` for the ${vertical.name} workspace` : ''}. Ask an owner or admin if you need access to this area.
      </p>
      <Link to="/app/dashboard" className="mt-6">
        <Button variant="secondary">
          <ArrowLeft className="size-4" /> Back to dashboard
        </Button>
      </Link>
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <WorkspaceProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/invite" element={<Invite />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/start" element={<ProtectedStart />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/app" element={<ProtectedApp />}>
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="pos" element={<RequireArea area="sales"><PosPage /></RequireArea>} />
            <Route path="operations" element={<RequireArea area="operations"><Operations /></RequireArea>} />
            <Route path="catalogue" element={<RequireArea area="catalogue"><Catalogue /></RequireArea>} />
            <Route path="inventory" element={<RequireArea area={['inventory', 'purchases']}><Inventory /></RequireArea>} />
            <Route path="accounting" element={<RequireArea area="accounting"><Accounting /></RequireArea>} />
            <Route path="customers" element={<RequireArea area="customers"><Customers /></RequireArea>} />
            <Route path="staff" element={<RequireArea area="hr"><Staff /></RequireArea>} />
            <Route path="reports" element={<Reports />} />
            <Route path="settings" element={<RequireArea area="settings"><Settings /></RequireArea>} />
            <Route path="*" element={<Navigate to="/app/dashboard" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
          <ToastViewport />
        </WorkspaceProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
