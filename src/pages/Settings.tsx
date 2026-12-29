import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  CreditCard,
  Download,
  History,
  Landmark,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Textarea,
  Toggle,
} from '../components/ui'
import { cn, formatDateTime, uid } from '../lib/format'
import { translate } from '../lib/i18n'
import { branchName } from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { Lang, PaymentMethod } from '../lib/types'
import { PAYMENT_OPTIONS } from '../lib/verticals'

export default function Settings() {
  const { state, vertical, mutate, resetWorkspace, clearWorkspace, setLang, toggleTheme, toast } = useWorkspace()
  const navigate = useNavigate()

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
  }, [state?.org.name, state?.org.panVat, state?.org.phone, state?.org.email, state?.org.address, state?.settings.vatRate, state?.settings.invoicePrefix, state?.settings.receiptFooter])

  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)

  const saveProfile = () => {
    if (!orgName.trim() || !panVat.trim()) {
      toast('Business name and PAN/VAT are required.', 'error')
      return
    }
    mutate(
      (s) => ({
        ...s,
        org: {
          ...s.org,
          name: orgName.trim(),
          panVat: panVat.trim(),
          phone: orgPhone.trim(),
          email: orgEmail.trim(),
          address: orgAddress.trim(),
        },
      }),
      'Business profile saved.',
    )
  }

  const saveTax = () => {
    const pct = Number(vatPct)
    if (!(pct >= 0 && pct <= 100)) {
      toast('VAT rate must be between 0 and 100.', 'error')
      return
    }
    if (!prefix.trim()) {
      toast('Invoice prefix is required.', 'error')
      return
    }
    mutate(
      (s) => ({
        ...s,
        settings: { ...s.settings, vatRate: Math.round(pct * 100) / 10000, invoicePrefix: prefix.trim().toUpperCase(), receiptFooter: footer.trim() },
      }),
      'Tax & invoice settings saved.',
    )
  }

  const addBranch = () => {
    if (!branchNameInput.trim()) {
      toast('Branch name is required.', 'error')
      return
    }
    mutate((s) => ({
      ...s,
      branches: [
        ...s.branches,
        {
          id: uid('br'),
          name: branchNameInput.trim(),
          address: branchAddress.trim() || branchNameInput.trim(),
          phone: branchPhone.trim() || s.org.phone,
        },
      ],
    }))
    toast(`${branchNameInput.trim()} added as a branch.`, 'success')
    setBranchOpen(false)
    setBranchNameInput('')
    setBranchAddress('')
    setBranchPhone('')
  }

  const togglePayment = (id: PaymentMethod, enabled: boolean) => {
    const enabledCount = Object.values(state.settings.paymentMethods).filter(Boolean).length
    if (!enabled && enabledCount <= 1) {
      toast('Keep at least one payment method enabled.', 'error')
      return
    }
    mutate((s) => ({
      ...s,
      settings: { ...s.settings, paymentMethods: { ...s.settings.paymentMethods, [id]: enabled } },
    }))
  }

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nepalbiz-${state.verticalId}-workspace.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('Workspace JSON downloaded.', 'success')
  }

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${branchName(state, state.branches[0].id)}`}
        title={t('settings.title')}
        subtitle={t('settings.sub')}
        actions={
          <>
            <Button variant="secondary" size="md" onClick={() => navigate('/start')}>
              Switch template
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                if (window.confirm('Reset this workspace to fresh demo data? Your changes in this browser will be replaced.')) {
                  resetWorkspace()
                }
              }}
            >
              <RotateCcw className="size-4" /> Reset demo data
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          {/* Business profile */}
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><Building2 className="size-4.5" /></span>
                <div>
                  <h2 className="font-display text-base font-semibold text-ink">Business profile</h2>
                  <p className="mt-0.5 text-[11px] text-muted">Shown on receipts, invoices and reports</p>
                </div>
              </div>
              <Badge tone="neutral">{state.org.currency} · {state.org.fiscalYear}</Badge>
            </div>
            <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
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
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted">Fiscal year {state.org.fiscalYear} BS · timezone Asia/Kathmandu</span>
              <Button size="sm" onClick={saveProfile}>Save profile</Button>
            </div>
          </Card>

          {/* Tax & invoice */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><Landmark className="size-4.5" /></span>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Tax &amp; invoice series</h2>
                <p className="mt-0.5 text-[11px] text-muted">Nepal VAT and receipt numbering</p>
              </div>
            </div>
            <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
              <Field label="VAT rate (%)" hint="Standard VAT in Nepal is 13%">
                <Input type="number" min={0} max={100} step={0.5} value={vatPct} onChange={(e) => setVatPct(e.target.value)} />
              </Field>
              <Field label="Invoice prefix" hint={`Next: ${prefix || 'INV'}-${new Date().getFullYear()}-${String(state.invoiceSeq + 1).padStart(4, '0')}`}>
                <Input value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} maxLength={8} />
              </Field>
              <Field label="Receipt footer" className="sm:col-span-2">
                <Textarea rows={2} value={footer} onChange={(e) => setFooter(e.target.value)} maxLength={120} />
              </Field>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted">Invoice numbers stay sequential and immutable per fiscal year.</span>
              <Button size="sm" onClick={saveTax}>Save tax settings</Button>
            </div>
          </Card>

          {/* Payments */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand"><CreditCard className="size-4.5" /></span>
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Payment methods</h2>
                <p className="mt-0.5 text-[11px] text-muted">Enabled methods appear at POS checkout</p>
              </div>
            </div>
            <div className="mt-4 divide-y divide-line">
              {PAYMENT_OPTIONS.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <div className="text-xs font-medium text-ink">{m.label}</div>
                    <div className="mt-0.5 text-[11px] text-muted">{m.hint}</div>
                  </div>
                  <Toggle
                    checked={state.settings.paymentMethods[m.id]}
                    onChange={(v) => togglePayment(m.id, v)}
                    label={`${m.label} payment method`}
                  />
                </div>
              ))}
            </div>
            <p className="mt-2 rounded-xl bg-surface-2 px-3 py-2 text-[10px] leading-relaxed text-muted">
              FonePay opens a dynamic QR with the exact bill amount; eSewa/Khalti are recorded as wallet settlements. Integrations are simulated in this demo.
            </p>
          </Card>
        </div>

        <div className="space-y-4">
          {/* Branches */}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">Branches</h2>
                <p className="mt-0.5 text-[11px] text-muted">{state.branches.length} locations · switch from the top bar</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setBranchOpen(true)}>
                <Plus className="size-3.5" /> Add branch
              </Button>
            </div>
            <div className="mt-4 space-y-2">
              {state.branches.map((b) => (
                <div key={b.id} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface-2/40 px-3.5 py-3">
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

          {/* Preferences */}
          <Card className="p-5">
            <h2 className="font-display text-base font-semibold text-ink">Preferences</h2>
            <div className="mt-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-ink">Theme</div>
                  <div className="mt-0.5 text-[11px] text-muted">Light or dark workspace</div>
                </div>
                <div className="inline-flex rounded-xl border border-line bg-surface-2 p-0.5">
                  <button
                    type="button"
                    onClick={() => state.settings.theme === 'dark' && toggleTheme()}
                    className={cn(
                      'focus-ring flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-medium transition',
                      state.settings.theme === 'light' ? 'bg-surface text-ink shadow-sm' : 'text-muted',
                    )}
                  >
                    <Sun className="size-3.5" /> Light
                  </button>
                  <button
                    type="button"
                    onClick={() => state.settings.theme === 'light' && toggleTheme()}
                    className={cn(
                      'focus-ring flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-medium transition',
                      state.settings.theme === 'dark' ? 'bg-surface text-ink shadow-sm' : 'text-muted',
                    )}
                  >
                    <Moon className="size-3.5" /> Dark
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-ink">Language</div>
                  <div className="mt-0.5 text-[11px] text-muted">Shell &amp; common actions</div>
                </div>
                <div className="inline-flex rounded-xl border border-line bg-surface-2 p-0.5">
                  {(['en', 'ne'] as Lang[]).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setLang(l)}
                      className={cn(
                        'focus-ring rounded-[10px] px-3 py-1.5 text-xs font-medium transition',
                        lang === l ? 'bg-surface text-ink shadow-sm' : 'text-muted',
                        l === 'ne' && 'font-np',
                      )}
                    >
                      {l === 'en' ? 'English' : 'नेपाली'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-3.5">
                <div>
                  <div className="text-xs font-medium text-ink">Low stock alerts</div>
                  <div className="mt-0.5 text-[11px] text-muted">Highlight items at or below reorder level</div>
                </div>
                <Toggle
                  checked={state.settings.lowStockAlerts}
                  onChange={(v) => mutate((s) => ({ ...s, settings: { ...s.settings, lowStockAlerts: v } }))}
                  label="Low stock alerts"
                />
              </div>
            </div>
          </Card>

          {/* Data */}
          <Card className="p-5">
            <h2 className="font-display text-base font-semibold text-ink">Data &amp; workspace</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              This demo saves everything in this browser’s local storage. Export a JSON snapshot or clear the workspace to start over.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Button variant="secondary" size="sm" onClick={exportJson}>
                <Download className="size-3.5" /> Export JSON
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (window.confirm('Clear this workspace and all local demo data?')) {
                    clearWorkspace()
                    navigate('/')
                  }
                }}
              >
                <Trash2 className="size-3.5" /> Clear workspace
              </Button>
            </div>
          </Card>

          {/* Audit */}
          <Card className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3.5">
              <History className="size-4 text-brand" />
              <div>
                <h2 className="font-display text-sm font-semibold text-ink">Recent activity</h2>
                <p className="mt-0.5 text-[11px] text-muted">Append-only audit trail (latest 6)</p>
              </div>
            </div>
            <div className="divide-y divide-line">
              {state.audit.slice(0, 6).map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-ink">{a.action}</div>
                    <div className="mt-0.5 text-[10px] text-muted">{a.user} · {a.entity} · {formatDateTime(a.at)}</div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={branchOpen}
        onClose={() => setBranchOpen(false)}
        title="Add branch"
        subtitle="New branches can receive stock, sales and staff"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setBranchOpen(false)}>Cancel</Button>
            <Button onClick={addBranch} disabled={!branchNameInput.trim()}>Add branch</Button>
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
    </div>
  )
}
