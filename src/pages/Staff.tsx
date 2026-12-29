import { useState } from 'react'
import { Building2, CheckCircle2, Clock, Plus, UserPlus, Users, Wallet } from 'lucide-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatCard,
} from '../components/ui'
import { cn, formatDate, npr, toISODate } from '../lib/format'
import { translate } from '../lib/i18n'
import { addStaff, toggleAttendance } from '../lib/operations'
import { branchName } from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { Staff as StaffMember } from '../lib/types'

export default function Staff() {
  const { state, vertical, mutate, toast } = useWorkspace()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [phone, setPhone] = useState('')
  const [salary, setSalary] = useState('25000')
  const [shift, setShift] = useState<StaffMember['shift']>('Morning')
  const [branchId, setBranchId] = useState('')

  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const todayKey = toISODate(new Date())

  const visibleStaff =
    state.currentBranchId === 'all' ? state.staff : state.staff.filter((s) => s.branchId === state.currentBranchId)

  const attendanceFor = (staffId: string) => state.attendance.find((a) => a.staffId === staffId && a.date === todayKey)
  const onDuty = visibleStaff.filter((s) => {
    const a = attendanceFor(s.id)
    return Boolean(a?.clockIn && !a.clockOut)
  }).length
  const present = visibleStaff.filter((s) => Boolean(attendanceFor(s.id)?.clockIn)).length
  const payroll = visibleStaff.reduce((sum, s) => sum + s.salary, 0)
  const branchesStaffed = new Set(visibleStaff.map((s) => s.branchId)).size

  const openAdd = () => {
    setName('')
    setRole('')
    setPhone('')
    setSalary('25000')
    setShift('Morning')
    setBranchId(state.branches[0].id)
    setOpen(true)
  }

  const save = () => {
    const next = mutate(
      (s) =>
        addStaff(s, {
          name,
          role,
          phone,
          salary: Number(salary) || 0,
          shift,
          branchId: branchId || state.branches[0].id,
        }),
      `${name.trim() || 'Staff member'} added to the ${vertical.staffLabel.toLowerCase()}.`,
    )
    if (next) setOpen(false)
  }

  const clock = (member: StaffMember) => {
    const existing = attendanceFor(member.id)
    const label = !existing || !existing.clockIn ? `${member.name} clocked in.` : `${member.name} clocked out.`
    const next = mutate((s) => toggleAttendance(s, member.id))
    if (next) toast(label, 'success')
  }

  const ssf = Math.round(payroll * 0.11)
  const tax = Math.round((payroll - ssf) * 0.1)
  const net = payroll - ssf - tax

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${state.currentBranchId === 'all' ? t('app.branch.all') : branchName(state, state.currentBranchId)}`}
        title={vertical.staffLabel}
        subtitle={t('staff.sub')}
        actions={
          <Button size="md" onClick={openAdd}>
            <UserPlus className="size-4" /> Add staff
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Team members" value={visibleStaff.length} icon={<Users className="size-4" />} hint={`${state.staff.length} across all branches`} />
        <StatCard label="Present today" value={present} icon={<CheckCircle2 className="size-4" />} hint={`${onDuty} still on duty`} tone="brand" />
        <StatCard label="Monthly payroll" value={npr(payroll)} icon={<Wallet className="size-4" />} hint="Basic salary of shown staff" />
        <StatCard label="Branches staffed" value={branchesStaffed} icon={<Building2 className="size-4" />} hint={`of ${state.branches.length} branches`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div>
          {visibleStaff.length === 0 ? (
            <EmptyState icon={<Users className="size-4" />} title="No staff in this branch" description="Add a team member to start tracking attendance." action={<Button size="sm" onClick={openAdd}>Add staff</Button>} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {visibleStaff.map((s) => {
                const a = attendanceFor(s.id)
                const clockedIn = Boolean(a?.clockIn)
                const done = Boolean(a?.clockIn && a.clockOut)
                return (
                  <Card key={s.id} className="flex flex-col p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={s.name} className="size-10 text-xs" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-ink">{s.name}</div>
                          <div className="truncate text-[11px] text-muted">{s.role}</div>
                        </div>
                      </div>
                      <Badge tone={done ? 'success' : clockedIn ? 'lime' : 'neutral'}>
                        {done ? 'Done' : clockedIn ? 'On duty' : 'Off'}
                      </Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span>{branchName(state, s.branchId)}</span>
                      <span className="text-right">{s.shift} shift</span>
                      <span className="num">{s.phone}</span>
                      <span className="num text-right font-medium text-ink-soft">{npr(s.salary)}/mo</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                      <div className="flex items-center gap-1.5 text-[11px] text-muted">
                        <Clock className="size-3.5" />
                        {done
                          ? `${a?.clockIn} – ${a?.clockOut}`
                          : clockedIn
                            ? `In at ${a?.clockIn}`
                            : a && !a.clockIn
                              ? 'Absent today'
                              : 'Not clocked in'}
                      </div>
                      {!done ? (
                        <Button size="sm" variant={clockedIn ? 'secondary' : 'primary'} onClick={() => clock(s)}>
                          {clockedIn ? 'Clock out' : 'Clock in'}
                        </Button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok">
                          <CheckCircle2 className="size-3.5" /> Shift closed
                        </span>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-ink">Payroll preview</h2>
              <Badge tone="neutral">Indicative</Badge>
            </div>
            <p className="mt-1 text-[11px] text-muted">Monthly estimate for staff shown · {visibleStaff.length} people</p>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between text-muted"><span>Gross basic salary</span><span className="num font-medium text-ink">{npr(payroll)}</span></div>
              <div className="flex justify-between text-muted"><span>SSF employee (11%)</span><span className="num">− {npr(ssf)}</span></div>
              <div className="flex justify-between text-muted"><span>Income tax (est. 10%)</span><span className="num">− {npr(tax)}</span></div>
              <div className="flex justify-between border-t border-line pt-2 text-sm font-semibold text-ink"><span>Net payable</span><span className="num">{npr(net)}</span></div>
            </div>
            <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-[10px] leading-relaxed text-muted">
              Demo estimate only. Production payroll would use SSF rules, progressive income-tax slabs and per-employee attendance.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-sm font-semibold text-ink">Shift roster</h2>
            <div className="mt-3 space-y-3">
              {(['Morning', 'Full day', 'Evening'] as const).map((shiftName) => {
                const group = visibleStaff.filter((s) => s.shift === shiftName)
                if (group.length === 0) return null
                return (
                  <div key={shiftName}>
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{shiftName} · {group.length}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {group.map((s) => (
                        <span key={s.id} className={cn('inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-0.5 pl-0.5 pr-2 text-[10px] text-ink-soft')}>
                          <Avatar name={s.name} className="size-5 text-[8px]" />
                          {s.name.split(' ')[0]}
                        </span>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 border-t border-line pt-3 text-[10px] text-muted">
              Today · {formatDate(new Date())} · {todayKey}
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add staff member"
        subtitle="They will be available for attendance, rosters and POS attribution"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={!name.trim() || !role.trim()}>Add to team</Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Full name">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sita Gurung" maxLength={60} />
            </Field>
            <Field label="Role">
              <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Cashier, Stylist" maxLength={40} />
            </Field>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Phone">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+977 98XXXXXXXX" />
            </Field>
            <Field label="Monthly salary (NPR)">
              <Input type="number" min={0} step={1000} value={salary} onChange={(e) => setSalary(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Shift">
              <Select value={shift} onChange={(e) => setShift(e.target.value as StaffMember['shift'])}>
                <option value="Morning">Morning</option>
                <option value="Full day">Full day</option>
                <option value="Evening">Evening</option>
              </Select>
            </Field>
            <Field label="Branch">
              <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
                {state.branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      </Modal>
    </div>
  )
}
