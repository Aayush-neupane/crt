import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  CreditCard,
  Download,
  History,
  KeyRound,
  Landmark,
  LogOut,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  SegmentedTabs,
  Select,
  Textarea,
  Toggle,
} from '../components/ui'
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, errorMessage, type TeamMember } from '../lib/api'
import { cn, formatDateTime } from '../lib/format'
import { translate } from '../lib/i18n'
import { ROLE_DESCRIPTIONS, ROLE_LABELS, ROLE_ORDER } from '../lib/permissions'
import { branchName } from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { Lang, PaymentMethod, Role } from '../lib/types'
import { PAYMENT_OPTIONS } from '../lib/verticals'

type Tab = 'profile' | 'team' | 'tax' | 'payments' | 'account'

export default function Settings() {
  const {
    state,
    vertical,
    user,
    role,
    isDemo,
    saveOrg,
    setSettings,
    addBranch,
    resetWorkspace,
    toggleTheme,
    setLang,
    logout,
    toast,
  } = useWorkspace()
  const navigate = useNavigate()

  const [tab, setTab] = useState<Tab>('profile')

  const [orgName, setOrgName] = useState(state?.org.name ?? '')
  const [panVat, setPanVat] = useState(state?.org.panVat ?? '')
  const [orgPhone, setOrgPhone] = useState(state?.org.phone ?? '')
  const [orgEmail, setOrgEmail] = useState(state?.org.email ?? '')
  const [orgAddress, setOrgAddress] = useState(state?.org.address ?? '')
  const [vatPct, setVatPct] = useState(String(Math.round((state?.settings.vatRate ?? 0.13) * 100)))
  const [prefix, setPrefix] = useState(state?.settings.invoicePrefix ?? 'INV')
  const [footer, setFooter] = useState(state?.settings.receiptFooter ?? '')

  const [branchOpen, setBranchOpen] = useState(false)
  const [branchNameInput, setBranchNameInput] = useState('')
  const [branchAddress, setBranchAddress] = useState('')
  const [branchPhone, setBranchPhone] = useState('')

  const [members, setMembers] = useState<TeamMember[]>([])
  const [teamLoading, setTeamLoading] = useState(false)
  const [teamLoaded, setTeamLoaded] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [memberName, setMemberName] = useState('')
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState<Role>('cashier')
  const [inviteLink, setInviteLink] = useState('')
  const [memberError, setMemberError] = useState('')
  const [memberSaving, setMemberSaving] = useState(false)
  const [roleBusy, setRoleBusy] = useState<string | null>(null)
  const [inviteBusy, setInviteBusy] = useState<string | null>(null)

  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  useEffect(() => {
    if (!state) return
    setOrgName(state.org.name)
    setPanVat(state.org.panVat)
    setOrgPhone(state.org.phone)
    setOrgEmail(state.org.email)
    setOrgAddress(state.org.address)
    setVatPct(String(Math.round(state.settings.vatRate * 100)))
    setPrefix(state.settings.invoicePrefix)
    setFooter(state.settings.receiptFooter)
  }, [
    state?.org.name,
    state?.org.panVat,
    state?.org.phone,
    state?.org.email,
    state?.org.address,
    state?.settings.vatRate,
    state?.settings.invoicePrefix,
    state?.settings.receiptFooter,
  ])

  const loadTeam = async () => {
    setTeamLoading(true)
    try {
      const res = await apiGet<{ members: TeamMember[] }>('/team')
      setMembers(res.members)
      setTeamLoaded(true)
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setTeamLoading(false)
    }
  }

  useEffect(() => {
    if (tab === 'team' && !teamLoaded && state) void loadTeam()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, teamLoaded, state])

  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)

  const saveProfile = async () => {
    if (!orgName.trim() || !panVat.trim()) {
      toast('Business name and PAN/VAT are required.', 'error')
      return
    }
    await saveOrg({
      name: orgName.trim(),
      panVat: panVat.trim(),
      phone: orgPhone.trim(),
      email: orgEmail.trim(),
      address: orgAddress.trim(),
    })
  }

  const saveTax = async () => {
    const pct = Number(vatPct)
    if (!(pct >= 0 && pct <= 100)) {
      toast('VAT rate must be between 0 and 100.', 'error')
      return
    }
    if (!prefix.trim()) {
      toast('Invoice prefix is required.', 'error')
      return
    }
    const ok = await setSettings({
      vatRate: Math.round(pct * 100) / 10000,
      invoicePrefix: prefix.trim().toUpperCase(),
      receiptFooter: footer.trim(),
    })
    if (ok) toast('Tax & invoice settings saved.', 'success')
  }

  const addNewBranch = async () => {
    if (!branchNameInput.trim()) {
      toast('Branch name is required.', 'error')
      return
    }
    const ok = await addBranch({
      name: branchNameInput.trim(),
      address: branchAddress.trim() || branchNameInput.trim(),
      phone: branchPhone.trim() || undefined,
    })
    if (ok) {
      setBranchOpen(false)
      setBranchNameInput('')
      setBranchAddress('')
      setBranchPhone('')
    }
  }

  const togglePayment = async (id: PaymentMethod, enabled: boolean) => {
    const next = { ...state.settings.paymentMethods, [id]: enabled }
    if (!Object.values(next).some(Boolean)) {
      toast('Keep at least one payment method enabled.', 'error')
      return
    }
    await setSettings({ paymentMethods: next })
  }

  const exportJson = async () => {
    try {
      const data = await apiGet<{ snapshot: unknown; exportedAt: string }>('/workspace/export')
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `khatalaya-${state.verticalId}-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast('Workspace JSON exported.', 'success')
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  const openAddMember = () => {
    setMemberName('')
    setMemberEmail('')
    setMemberRole('cashier')
    setMemberError('')
    setInviteLink('')
    setAddOpen(true)
  }

  const addMember = async () => {
    setMemberError('')
    if (!memberName.trim() || !memberEmail.trim()) {
      setMemberError('Name and email are required.')
      return
    }
    setMemberSaving(true)
    try {
      const res = await apiPost<{ members: TeamMember[]; invite?: { devLink?: string; email: string; delivery: string } }>('/team', {
        name: memberName.trim(),
        email: memberEmail.trim(),
        role: memberRole,
      })
      setMembers(res.members)
      if (res.invite?.devLink) {
        setInviteLink(res.invite.devLink)
        toast(`${memberName.trim()} added. Share the invite link to set their password.`, 'success')
      } else {
        toast(`Invite email sent to ${memberEmail.trim()}.`, 'success')
        setAddOpen(false)
      }
    } catch (err) {
      if (err instanceof ApiError) setMemberError(err.message)
      else setMemberError(errorMessage(err))
    } finally {
      setMemberSaving(false)
    }
  }

  const resendInvite = async (member: TeamMember) => {
    setInviteBusy(member.id)
    try {
      const res = await apiPost<{ members: TeamMember[]; invite?: { devLink?: string; email: string; delivery: string } }>(`/team/${member.id}/invite`)
      setMembers(res.members)
      if (res.invite?.devLink) {
        setMemberName(member.name)
        setMemberRole(member.role)
        setMemberError('')
        setInviteLink(res.invite.devLink)
        setAddOpen(true)
        toast('Invite link ready.', 'success')
      } else {
        toast(`Invite email resent to ${member.email}.`, 'success')
      }
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setInviteBusy(null)
    }
  }

  const changeRole = async (memberId: string, nextRole: Role) => {
    setRoleBusy(memberId)
    try {
      const res = await apiPatch<{ members: TeamMember[] }>(`/team/${memberId}`, { role: nextRole })
      setMembers(res.members)
      toast(`Role updated to ${ROLE_LABELS[nextRole].toLowerCase()}.`, 'success')
    } catch (err) {
      toast(errorMessage(err), 'error')
    } finally {
      setRoleBusy(null)
    }
  }

  const removeMember = async (member: TeamMember) => {
    if (!window.confirm(`Remove ${member.name} from this workspace?`)) return
    try {
      const res = await apiDelete<{ members: TeamMember[] }>(`/team/${member.id}`)
      setMembers(res.members)
      toast(`${member.name} removed from the workspace.`, 'success')
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
  }

  const changePassword = async () => {
    setPwError('')
    if (!pwCurrent || !pwNew) {
      setPwError('Enter your current and new password.')
      return
    }
    if (pwNew.length < 8 || !/[a-zA-Z]/.test(pwNew) || !/\d/.test(pwNew)) {
      setPwError('New password must be at least 8 characters with a letter and a number.')
      return
    }
    if (pwNew !== pwConfirm) {
      setPwError('New passwords do not match.')
      return
    }
    setPwBusy(true)
    try {
      await apiPost('/auth/change-password', { currentPassword: pwCurrent, newPassword: pwNew })
      toast('Password changed. Other sessions were signed out.', 'success')
      setPwCurrent('')
      setPwNew('')
      setPwConfirm('')
    } catch (err) {
      setPwError(errorMessage(err))
    } finally {
      setPwBusy(false)
    }
  }

  const signOut = async () => {
    await logout()
    navigate('/')
  }

  const tabs: { value: Tab; label: string }[] = [
    { value: 'profile', label: 'Business profile' },
    { value: 'team', label: 'Team & roles' },
    { value: 'tax', label: 'Tax & invoices' },
    { value: 'payments', label: 'Payments' },
    { value: 'account', label: 'Account & preferences' },
  ]

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${branchName(state, state.branches[0].id)}`}
        title={t('settings.title')}
        subtitle={t('settings.sub')}
        actions={
          <Button variant="secondary" size="md" onClick={signOut}>
            <LogOut className="size-4" /> Sign out
          </Button>
        }
      />

      <SegmentedTabs tabs={tabs} value={tab} onChange={setTab} />

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.15fr_1fr]">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-[10px] border border-line bg-surface-2 text-ink-soft">
                  <Building2 className="size-4" />
                </span>
                <div>
                  <h2 className="font-display text-[1.35rem] font-normal text-ink">Business profile</h2>
                  <p className="mt-0.5 text-[11px] text-muted">Printed on receipts, tax invoices and reports</p>
                </div>
              </div>
              <Badge tone="neutral">{state.org.currency} · {state.org.fiscalYear} BS</Badge>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Business name" className="sm:col-span-2">
                <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} maxLength={60} />
              </Field>
              <Field label="PAN / VAT number">
                <Input value={panVat} onChange={(e) => setPanVat(e.target.value)} maxLength={20} />
              </Field>
              <Field label="Phone">
                <Input value={orgPhone} onChange={(e) => setOrgPhone(e.target.value)} maxLength={30} />
              </Field>
              <Field label="Email">
                <Input type="email" value={orgEmail} onChange={(e) => setOrgEmail(e.target.value)} maxLength={60} />
              </Field>
              <Field label="Address">
                <Input value={orgAddress} onChange={(e) => setOrgAddress(e.target.value)} maxLength={80} />
              </Field>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                FY {state.org.fiscalYear} BS · Asia/Kathmandu
              </span>
              <Button size="sm" onClick={() => void saveProfile()}>Save profile</Button>
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[1.35rem] font-normal text-ink">Branches</h2>
                  <p className="mt-0.5 text-[11px] text-muted">{state.branches.length} locations · switch from the top bar</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setBranchOpen(true)}>
                  <Plus className="size-3.5" /> Add branch
                </Button>
              </div>
              <div className="mt-4 space-y-2">
                {state.branches.map((b) => (
                  <div key={b.id} className="flex items-start justify-between gap-3 rounded-[10px] border border-line bg-surface-2/40 px-3.5 py-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                        {b.name}
                        {b.isMain && <Badge tone="lime">Main</Badge>}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-muted">{b.address}</div>
                      <div className="num text-[10px] text-muted">{b.phone}</div>
                    </div>
                    {state.currentBranchId === b.id && <Badge tone="info">Viewing</Badge>}
                  </div>
                ))}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-line px-5 py-4">
                <History className="size-4 text-brand" />
                <div>
                  <h2 className="font-display text-[1.2rem] font-normal text-ink">Recent activity</h2>
                  <p className="mt-0.5 text-[11px] text-muted">Append-only audit trail</p>
                </div>
              </div>
              <div className="divide-y divide-line">
                {state.audit.slice(0, 6).map((a) => (
                  <div key={a.id} className="px-5 py-2.5 text-xs">
                    <div className="truncate font-medium text-ink">{a.action}</div>
                    <div className="mt-0.5 text-[10px] text-muted">{a.user} · {a.entity} · {formatDateTime(a.at)}</div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'team' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-[1.35rem] font-normal text-ink">Team &amp; access</h2>
                <p className="mt-0.5 text-[11px] text-muted">Roles are enforced by the API on every request</p>
              </div>
              <Button size="sm" onClick={openAddMember}>
                <UserPlus className="size-3.5" /> Add member
              </Button>
            </div>
            {teamLoading && members.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-muted">Loading team…</div>
            ) : (
              <div className="divide-y divide-line">
                {members.map((m) => {
                  const isSelf = m.id === user?.id
                  return (
                    <div key={m.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar name={m.name} className="size-9" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-ink">
                            <span className="truncate">{m.name}</span>
                            {isSelf && <Badge tone="info">You</Badge>}
                            {m.invitePending && <Badge tone="warn">Invite pending</Badge>}
                          </div>
                          <div className="truncate text-[11px] text-muted">{m.email}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {m.invitePending && (
                          <Button size="sm" variant="secondary" disabled={inviteBusy === m.id} onClick={() => void resendInvite(m)}>
                            <Send className="size-3.5" /> {inviteBusy === m.id ? 'Sending…' : 'Resend'}
                          </Button>
                        )}
                        <Select
                          value={m.role}
                          aria-label={`Role for ${m.name}`}
                          onChange={(e) => void changeRole(m.id, e.target.value as Role)}
                          disabled={roleBusy === m.id}
                          className="h-9 w-[140px] text-xs"
                        >
                          {ROLE_ORDER.map((r) => (
                            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                          ))}
                        </Select>
                        {!isSelf && (
                          <Button size="sm" variant="ghost" onClick={() => void removeMember(m)} aria-label={`Remove ${m.name}`}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
                {!teamLoading && members.length === 0 && (
                  <div className="px-5 py-8 text-center text-xs text-muted">No team members yet.</div>
                )}
              </div>
            )}
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-brand" />
              <h2 className="font-display text-[1.35rem] font-normal text-ink">How roles work</h2>
            </div>
            <div className="mt-4 space-y-3">
              {ROLE_ORDER.map((r) => (
                <div key={r} className="border-b border-line pb-3 last:border-0 last:pb-0">
                  <div className="text-xs font-semibold text-ink">{ROLE_LABELS[r]}</div>
                  <div className="mt-0.5 text-[11px] leading-relaxed text-muted">{ROLE_DESCRIPTIONS[r]}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 rounded-[10px] bg-surface-2 px-3 py-2.5 text-[10px] leading-relaxed text-muted">
              New members receive an expiring invite link (7 days) to set their own password. If email delivery is not configured, copy the link shown after adding them.
            </p>
          </Card>
        </div>
      )}

      {tab === 'tax' && (
        <Card className="max-w-3xl p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-[10px] border border-line bg-surface-2 text-ink-soft">
              <Landmark className="size-4" />
            </span>
            <div>
              <h2 className="font-display text-[1.35rem] font-normal text-ink">Tax &amp; invoice series</h2>
              <p className="mt-0.5 text-[11px] text-muted">Nepal VAT and immutable receipt numbering</p>
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <Field label="VAT rate (%)" hint="Standard VAT in Nepal is 13%">
              <Input type="number" min={0} max={100} step={0.5} value={vatPct} onChange={(e) => setVatPct(e.target.value)} />
            </Field>
            <Field label="Invoice prefix" hint={`Next invoice: ${prefix || 'INV'}-2083-${String(state.invoiceSeq + 1).padStart(4, '0')}`}>
              <Input value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} maxLength={8} />
            </Field>
            <Field label="Receipt footer" className="sm:col-span-2">
              <Textarea rows={2} value={footer} onChange={(e) => setFooter(e.target.value)} maxLength={120} />
            </Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            <span className="text-[11px] text-muted">Invoice numbers stay sequential and immutable per fiscal year.</span>
            <Button size="sm" onClick={() => void saveTax()}>Save tax settings</Button>
          </div>
        </Card>
      )}

      {tab === 'payments' && (
        <Card className="max-w-3xl p-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-[10px] border border-line bg-surface-2 text-ink-soft">
              <CreditCard className="size-4" />
            </span>
            <div>
              <h2 className="font-display text-[1.35rem] font-normal text-ink">Payment methods</h2>
              <p className="mt-0.5 text-[11px] text-muted">Enabled methods appear at POS checkout</p>
            </div>
          </div>
          <div className="mt-5 divide-y divide-line">
            {PAYMENT_OPTIONS.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 py-3.5">
                <div>
                  <div className="text-[13px] font-medium text-ink">{m.label}</div>
                  <div className="mt-0.5 text-[11px] text-muted">{m.hint}</div>
                </div>
                <Toggle
                  checked={state.settings.paymentMethods[m.id]}
                  onChange={(v) => void togglePayment(m.id, v)}
                  label={`${m.label} payment method`}
                />
              </div>
            ))}
          </div>
          <p className="mt-4 rounded-[10px] bg-surface-2 px-3.5 py-3 text-[11px] leading-relaxed text-muted">
            FonePay creates a settled payment intent and QR before the bill is recorded. eSewa, Khalti and card are recorded as counter settlements; webhook credentials are configured server-side.
          </p>
        </Card>
      )}

      {tab === 'account' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr]">
          <div className="space-y-4">
            <Card className="p-6">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-brand" />
                <h2 className="font-display text-[1.35rem] font-normal text-ink">Preferences</h2>
              </div>
              <div className="mt-5 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-medium text-ink">Theme</div>
                    <div className="mt-0.5 text-[11px] text-muted">Light or dark workspace</div>
                  </div>
                  <div className="inline-flex rounded-[10px] border border-line bg-surface-2 p-0.5">
                    {(['light', 'dark'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          if (state.settings.theme !== mode) void toggleTheme()
                        }}
                        className={cn(
                          'focus-ring rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition',
                          state.settings.theme === mode ? 'bg-surface text-ink shadow-sm' : 'text-muted',
                        )}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-medium text-ink">Language</div>
                    <div className="mt-0.5 text-[11px] text-muted">Shell &amp; common actions</div>
                  </div>
                  <div className="inline-flex rounded-[10px] border border-line bg-surface-2 p-0.5">
                    {(['en', 'ne'] as Lang[]).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => void setLang(l)}
                        className={cn(
                          'focus-ring rounded-lg px-3 py-1.5 text-xs font-medium transition',
                          lang === l ? 'bg-surface text-ink shadow-sm' : 'text-muted',
                          l === 'ne' && 'font-np',
                        )}
                      >
                        {l === 'en' ? 'English' : 'नेपाली'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
                  <div>
                    <div className="text-[13px] font-medium text-ink">Low stock alerts</div>
                    <div className="mt-0.5 text-[11px] text-muted">Highlight items at or below reorder level</div>
                  </div>
                  <Toggle
                    checked={state.settings.lowStockAlerts}
                    onChange={(v) => void setSettings({ lowStockAlerts: v })}
                    label="Low stock alerts"
                  />
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="font-display text-[1.35rem] font-normal text-ink">Data &amp; workspace</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Export a complete JSON snapshot of this workspace. {isDemo ? 'Demo workspaces can also be reset fresh.' : 'Real workspaces cannot be wiped from here — ask an owner to use database backups for recovery.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => void exportJson()}>
                  <Download className="size-3.5" /> Export JSON
                </Button>
                {isDemo && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (window.confirm('Reset this demo workspace to fresh seeded data?')) void resetWorkspace()
                    }}
                  >
                    <RotateCcw className="size-3.5" /> Reset demo data
                  </Button>
                )}
              </div>
            </Card>
          </div>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-brand" />
              <h2 className="font-display text-[1.35rem] font-normal text-ink">Password &amp; security</h2>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              Signed in as <span className="font-medium text-ink-soft">{user?.email}</span> · {role ? ROLE_LABELS[role] : ''}. Changing your password signs out other devices.
            </p>
            <div className="mt-5 space-y-4">
              {pwError && (
                <div role="alert" className="rounded-[10px] border border-danger/25 bg-danger/[0.06] px-3.5 py-2.5 text-xs text-danger">
                  {pwError}
                </div>
              )}
              <Field label="Current password">
                <Input type="password" value={pwCurrent} onChange={(e) => setPwCurrent(e.target.value)} autoComplete="current-password" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="New password">
                  <Input type="password" value={pwNew} onChange={(e) => setPwNew(e.target.value)} autoComplete="new-password" />
                </Field>
                <Field label="Confirm new password">
                  <Input type="password" value={pwConfirm} onChange={(e) => setPwConfirm(e.target.value)} autoComplete="new-password" />
                </Field>
              </div>
              <Button size="sm" onClick={() => void changePassword()} disabled={pwBusy}>
                Update password
              </Button>
            </div>
            <div className="mt-6 border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
              Sessions use httpOnly, SameSite cookies. Passwords are hashed with bcrypt; every API request is scoped to your organisation and role.
            </div>
          </Card>
        </div>
      )}

      {/* Add branch modal */}
      <Modal
        open={branchOpen}
        onClose={() => setBranchOpen(false)}
        title="Add branch"
        subtitle="New branches can receive stock, sales and staff"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBranchOpen(false)}>Cancel</Button>
            <Button onClick={() => void addNewBranch()} disabled={!branchNameInput.trim()}>Add branch</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field label="Branch name">
            <Input value={branchNameInput} onChange={(e) => setBranchNameInput(e.target.value)} placeholder="e.g. Baneshwor" maxLength={50} />
          </Field>
          <Field label="Address">
            <Input value={branchAddress} onChange={(e) => setBranchAddress(e.target.value)} placeholder="Ward, area, city" maxLength={80} />
          </Field>
          <Field label="Phone">
            <Input value={branchPhone} onChange={(e) => setBranchPhone(e.target.value)} placeholder="+977 01-XXXXXXX" maxLength={30} />
          </Field>
        </div>
      </Modal>

      {/* Add member modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title={inviteLink ? 'Invite ready' : 'Invite a team member'}
        subtitle={inviteLink ? 'Send this link to your teammate. It expires in 7 days and works once.' : 'They will set their own password through a secure invite link.'}
        size="md"
        footer={
          inviteLink ? (
            <Button onClick={() => setAddOpen(false)}>Done</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setAddOpen(false)}>Cancel</Button>
              <Button onClick={() => void addMember()} disabled={memberSaving || !memberName.trim() || !memberEmail.trim()}>
                {memberSaving ? 'Sending…' : 'Send invite'}
              </Button>
            </>
          )
        }
      >
        {inviteLink ? (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-ok/25 bg-ok/[0.06] px-3.5 py-3 text-xs leading-relaxed text-ink-soft">
              <span className="font-medium text-ink">{memberName.trim()}</span> is set as {ROLE_LABELS[memberRole].toLowerCase()}. Share this invite link so they can set a password and sign in.
            </div>
            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Invite link</div>
              <div className="mt-1.5 break-all font-mono text-[11px] text-ink-soft">{inviteLink}</div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(inviteLink).then(() => toast('Invite link copied.', 'success')).catch(() => toast('Could not copy automatically. Select the link above.', 'error'))
                }}
              >
                Copy link
              </Button>
              <span className="self-center text-[10px] text-muted">Email provider is not configured, so the link is shown here instead.</span>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {memberError && (
              <div role="alert" className="rounded-[10px] border border-danger/25 bg-danger/[0.06] px-3.5 py-2.5 text-xs text-danger">
                {memberError}
              </div>
            )}
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Full name">
                <Input value={memberName} onChange={(e) => setMemberName(e.target.value)} placeholder="e.g. Sita Gurung" maxLength={60} />
              </Field>
              <Field label="Email">
                <Input type="email" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} placeholder="name@business.com.np" />
              </Field>
            </div>
            <Field label="Role">
              <Select value={memberRole} onChange={(e) => setMemberRole(e.target.value as Role)}>
                {ROLE_ORDER.map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </Select>
            </Field>
            <div className="rounded-[10px] bg-surface-2 px-3.5 py-3 text-[11px] leading-relaxed text-muted">
              <span className="font-medium text-ink-soft">{ROLE_LABELS[memberRole]}:</span> {ROLE_DESCRIPTIONS[memberRole]}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
