import { useMemo, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  UserPlus,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react'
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
  SegmentedTabs,
  Select,
  StatCard,
} from '../components/ui'
import { cn, formatDate, formatDateTime, npr, toISODate } from '../lib/format'
import { translate } from '../lib/i18n'
import { calcPayroll } from '../lib/payroll'
import { branchName } from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { LeaveRequest, Staff as StaffMember } from '../lib/types'

type Tab = 'attendance' | 'leave' | 'payroll'

const LEAVE_TYPES: { id: LeaveRequest['type']; label: string }[] = [
  { id: 'annual', label: 'Annual leave' },
  { id: 'sick', label: 'Sick leave' },
  { id: 'unpaid', label: 'Unpaid leave' },
  { id: 'other', label: 'Other' },
]

const leaveTypeLabel = (type: LeaveRequest['type']) => LEAVE_TYPES.find((t) => t.id === type)?.label ?? type

function inclusiveDays(start: string, end: string) {
  const a = Date.parse(`${start}T00:00:00Z`)
  const b = Date.parse(`${end}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0
  return Math.round((b - a) / 86400000) + 1
}

export default function Staff() {
  const { state, vertical, addStaff, toggleAttendance, addLeave, setLeaveStatus, runPayroll, toast } = useWorkspace()
  const [tab, setTab] = useState<Tab>('attendance')

  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [phone, setPhone] = useState('')
  const [salary, setSalary] = useState('25000')
  const [shift, setShift] = useState<StaffMember['shift']>('Morning')
  const [branchId, setBranchId] = useState('')

  const [leaveOpen, setLeaveOpen] = useState(false)
  const [leaveStaff, setLeaveStaff] = useState('')
  const [leaveType, setLeaveType] = useState<LeaveRequest['type']>('annual')
  const [leaveStart, setLeaveStart] = useState(toISODate(new Date()))
  const [leaveEnd, setLeaveEnd] = useState(toISODate(new Date()))
  const [leaveReason, setLeaveReason] = useState('')
  const [leaveSaving, setLeaveSaving] = useState(false)
  const [leaveBusy, setLeaveBusy] = useState<string | null>(null)

  const todayKey = toISODate(new Date())
  const monthKey = todayKey.slice(0, 7)
  const [payrollMonth, setPayrollMonth] = useState(monthKey)
  const [workingDays, setWorkingDays] = useState('26')
  const [payrollBusy, setPayrollBusy] = useState(false)
  const [prorate, setProrate] = useState(false)

  const visibleStaff = useMemo(() => {
    if (!state) return []
    return state.currentBranchId === 'all' ? state.staff : state.staff.filter((s) => s.branchId === state.currentBranchId)
  }, [state])

  const preview = useMemo(() => {
    if (!state) return []
    const days = Math.max(1, Number(workingDays) || 26)
    return visibleStaff.map((member) => {
      const tracked = new Set(
        state.attendance
          .filter((a) => a.staffId === member.id && a.date.startsWith(payrollMonth) && a.clockIn)
          .map((a) => a.date),
      ).size
      const presentDays = prorate && tracked > 0 ? Math.min(days, tracked) : days
      return { member, presentDays, pay: calcPayroll(member.salary, presentDays, days, true) }
    })
  }, [state, visibleStaff, payrollMonth, workingDays, prorate])

  if (!state || !vertical) return null
  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)

  const attendanceFor = (staffId: string) => state.attendance.find((a) => a.staffId === staffId && a.date === todayKey)
  const onDuty = visibleStaff.filter((s) => {
    const a = attendanceFor(s.id)
    return Boolean(a?.clockIn && !a.clockOut)
  }).length
  const present = visibleStaff.filter((s) => Boolean(attendanceFor(s.id)?.clockIn)).length
  const staffName = (id: string) => state.staff.find((s) => s.id === id)?.name ?? 'Unknown'
  const branchStaff = useMemo(() => new Set(visibleStaff.map((s) => s.branchId)).size, [visibleStaff])

  const approvedToday = state.leaveRequests.filter((l) => l.status === 'approved' && l.startDate <= todayKey && l.endDate >= todayKey)
  const pendingLeave = state.leaveRequests.filter((l) => l.status === 'pending')
  const approvedThisYear = state.leaveRequests.filter((l) => l.status === 'approved' && l.startDate.startsWith(String(new Date().getFullYear())))

  const payrollTotals = preview.reduce(
    (acc, row) => ({
      gross: acc.gross + row.pay.gross,
      ssfEmployee: acc.ssfEmployee + row.pay.ssfEmployee,
      ssfEmployer: acc.ssfEmployer + row.pay.ssfEmployer,
      tax: acc.tax + row.pay.monthlyTax,
      net: acc.net + row.pay.net,
      cost: acc.cost + row.pay.employerCost,
    }),
    { gross: 0, ssfEmployee: 0, ssfEmployer: 0, tax: 0, net: 0, cost: 0 },
  )
  const monthPayslips = state.payslips.filter((p) => p.month === payrollMonth)
  const recentPayslips = state.payslips.slice(0, 8)

  const openAdd = () => {
    setName('')
    setRole('')
    setPhone('')
    setSalary('25000')
    setShift('Morning')
    setBranchId(state.branches[0].id)
    setOpen(true)
  }

  const save = async () => {
    const ok = await addStaff({
      name,
      role,
      phone,
      salary: Number(salary) || 0,
      shift,
      branchId: branchId || state.branches[0].id,
    })
    if (ok) setOpen(false)
  }

  const clock = async (member: StaffMember) => {
    const existing = attendanceFor(member.id)
    const label = !existing || !existing.clockIn ? `${member.name} clocked in.` : `${member.name} clocked out.`
    const ok = await toggleAttendance(member.id)
    if (ok) toast(label, 'success')
  }

  const openLeave = (staffId?: string) => {
    setLeaveStaff(staffId ?? visibleStaff[0]?.id ?? state.staff[0]?.id ?? '')
    setLeaveType('annual')
    setLeaveStart(todayKey)
    setLeaveEnd(todayKey)
    setLeaveReason('')
    setLeaveOpen(true)
  }

  const leaveDayCount = inclusiveDays(leaveStart, leaveEnd)

  const saveLeave = async () => {
    if (!leaveStaff || leaveDayCount <= 0) {
      toast('Choose a staff member and a valid date range.', 'error')
      return
    }
    setLeaveSaving(true)
    const ok = await addLeave({ staffId: leaveStaff, type: leaveType, startDate: leaveStart, endDate: leaveEnd, reason: leaveReason.trim() || undefined })
    setLeaveSaving(false)
    if (ok) setLeaveOpen(false)
  }

  const decideLeave = async (leave: LeaveRequest, status: 'approved' | 'rejected' | 'pending') => {
    setLeaveBusy(leave.id)
    await setLeaveStatus(leave.id, status)
    setLeaveBusy(null)
  }

  const savePayroll = async () => {
    setPayrollBusy(true)
    await runPayroll(payrollMonth, Math.max(1, Number(workingDays) || 26), prorate)
    setPayrollBusy(false)
  }

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${state.currentBranchId === 'all' ? t('app.branch.all') : branchName(state, state.currentBranchId)}`}
        title={vertical.staffLabel}
        subtitle="Attendance, leave, statutory payroll and payslips in one place."
        actions={
          <>
            {tab === 'leave' && (
              <Button size="md" variant="secondary" onClick={() => openLeave()}>
                <CalendarDays className="size-4" /> Request leave
              </Button>
            )}
            <Button size="md" onClick={openAdd}>
              <UserPlus className="size-4" /> Add staff
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Team members" value={visibleStaff.length} icon={<Users className="size-4" />} hint={`${branchStaff} of ${state.branches.length} branches staffed`} />
        <StatCard label="Present today" value={present} icon={<CheckCircle2 className="size-4" />} hint={`${onDuty} still on duty`} tone="brand" />
        <StatCard label="On leave today" value={approvedToday.length} icon={<CalendarDays className="size-4" />} hint={`${pendingLeave.length} request${pendingLeave.length === 1 ? '' : 's'} waiting`} />
        <StatCard label="Net payroll" value={npr(Math.round(payrollTotals.net))} icon={<Wallet className="size-4" />} hint={`${payrollMonth} · ${preview.length} people`} />
      </div>

      <div className="mt-4">
        <SegmentedTabs
          tabs={[
            { value: 'attendance' as Tab, label: 'Attendance' },
            { value: 'leave' as Tab, label: `Leave (${pendingLeave.length})` },
            { value: 'payroll' as Tab, label: 'Payroll & payslips' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>

      {tab === 'attendance' && (
        <div className="mt-4">
          {visibleStaff.length === 0 ? (
            <EmptyState icon={<Users className="size-4" />} title="No staff in this branch" description="Add a team member to start tracking attendance." action={<Button size="sm" onClick={openAdd}>Add staff</Button>} />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleStaff.map((s) => {
                const a = attendanceFor(s.id)
                const clockedIn = Boolean(a?.clockIn)
                const done = Boolean(a?.clockIn && a.clockOut)
                const onLeave = approvedToday.some((l) => l.staffId === s.id)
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
                      <Badge tone={onLeave ? 'warn' : done ? 'success' : clockedIn ? 'lime' : 'neutral'}>
                        {onLeave ? 'On leave' : done ? 'Done' : clockedIn ? 'On duty' : 'Off'}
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
                        <Button size="sm" variant={clockedIn ? 'secondary' : 'primary'} onClick={() => void clock(s)}>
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

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {(['Morning', 'Full day', 'Evening'] as const).map((shiftName) => {
              const group = visibleStaff.filter((s) => s.shift === shiftName)
              return (
                <Card key={shiftName} className="p-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-[1.15rem] font-medium text-ink">{shiftName} shift</h2>
                    <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{group.length} people</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {group.length === 0 ? (
                      <span className="text-[11px] text-muted">No one assigned.</span>
                    ) : (
                      group.map((s) => (
                        <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-0.5 pl-0.5 pr-2 text-[10px] text-ink-soft">
                          <Avatar name={s.name} className="size-5 text-[8px]" />
                          {s.name.split(' ')[0]}
                        </span>
                      ))
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
          <p className="mt-3 text-[10px] text-muted">Today · {formatDate(new Date())} · {todayKey}</p>
        </div>
      )}

      {tab === 'leave' && (
        <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-[1.3rem] font-medium text-ink">Leave requests</h2>
                <p className="mt-0.5 text-[11px] text-muted">Approve or reject requests; approved leave shows on the attendance board.</p>
              </div>
              <Button size="sm" onClick={() => openLeave()}>
                <Plus className="size-3.5" /> Request
              </Button>
            </div>
            {state.leaveRequests.length === 0 ? (
              <EmptyState icon={<CalendarDays className="size-4" />} title="No leave requests yet" description="Record a leave request for any staff member." action={<Button size="sm" onClick={() => openLeave()}>Request leave</Button>} />
            ) : (
              <div className="divide-y divide-line">
                {state.leaveRequests.map((leave) => (
                  <div key={leave.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13px] font-medium text-ink">{staffName(leave.staffId)}</span>
                        <Badge tone="neutral">{leaveTypeLabel(leave.type)}</Badge>
                        <Badge tone={leave.status === 'approved' ? 'success' : leave.status === 'rejected' ? 'danger' : 'warn'}>{leave.status}</Badge>
                      </div>
                      <div className="mt-1 text-[11px] text-muted">
                        {leave.startDate === leave.endDate ? leave.startDate : `${leave.startDate} → ${leave.endDate}`} · {leave.days} day{leave.days === 1 ? '' : 's'}
                        {leave.reason ? ` · ${leave.reason}` : ''}
                      </div>
                      <div className="mt-0.5 text-[10px] text-muted">Requested {formatDateTime(leave.createdAt)}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {leave.status !== 'approved' && (
                        <Button size="sm" variant={leave.status === 'pending' ? 'primary' : 'secondary'} disabled={leaveBusy === leave.id} onClick={() => void decideLeave(leave, 'approved')}>
                          <CheckCircle2 className="size-3.5" /> Approve
                        </Button>
                      )}
                      {leave.status !== 'rejected' && (
                        <Button size="sm" variant="secondary" disabled={leaveBusy === leave.id} onClick={() => void decideLeave(leave, 'rejected')}>
                          <XCircle className="size-3.5" /> Reject
                        </Button>
                      )}
                      {leave.status !== 'pending' && (
                        <Button size="sm" variant="ghost" disabled={leaveBusy === leave.id} onClick={() => void decideLeave(leave, 'pending')}>
                          Reopen
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <div className="space-y-4">
            <Card className="p-5">
              <h2 className="font-display text-[1.3rem] font-medium text-ink">Leave at a glance</h2>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-line bg-surface-2/60 p-3">
                  <div className="num font-display text-[2rem] font-medium leading-none text-ink">{pendingLeave.length}</div>
                  <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">Pending</div>
                </div>
                <div className="rounded-xl border border-line bg-surface-2/60 p-3">
                  <div className="num font-display text-[2rem] font-medium leading-none text-ink">{approvedToday.length}</div>
                  <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">Away today</div>
                </div>
                <div className="col-span-2 rounded-xl border border-line bg-surface-2/60 p-3">
                  <div className="num font-display text-[2rem] font-medium leading-none text-ink">{approvedThisYear.reduce((s, l) => s + l.days, 0)}</div>
                  <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">Approved days in {new Date().getFullYear()}</div>
                </div>
              </div>
              <p className="mt-4 rounded-xl bg-surface-2 px-3 py-2.5 text-[10.5px] leading-relaxed text-muted">
                Leave days are counted inclusively across weekends and public holidays. Adjust in your HR policy if your workplace closes on Saturdays.
              </p>
            </Card>
            <Card className="p-5">
              <h2 className="font-display text-[1.3rem] font-medium text-ink">By type</h2>
              <div className="mt-3 space-y-2.5">
                {LEAVE_TYPES.map((tp) => {
                  const count = state.leaveRequests.filter((l) => l.type === tp.id).length
                  return (
                    <div key={tp.id} className="flex items-center justify-between text-[12px]">
                      <span className="text-ink-soft">{tp.label}</span>
                      <span className="num text-muted">{count}</span>
                    </div>
                  )
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'payroll' && (
        <div className="mt-4 space-y-4">
          <Card className="p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="font-display text-[1.4rem] font-medium text-ink">Payroll run</h2>
                <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-muted">
                  Nepal FY 2082/83 individual slabs, SSF enrolled: SSF 11% employee and 20% employer on gross, 1% first-band tax waived. Full working days are paid by default; turn on attendance proration to pay only logged clock-in days for the month.
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-2.5">
                <Field label="Month">
                  <Input type="month" value={payrollMonth} onChange={(e) => setPayrollMonth(e.target.value || monthKey)} className="h-9 w-[150px] text-xs" />
                </Field>
                <Field label="Working days">
                  <Input type="number" min={1} max={31} value={workingDays} onChange={(e) => setWorkingDays(e.target.value)} className="num h-9 w-[92px] text-xs" />
                </Field>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prorate}
                  onClick={() => setProrate((v) => !v)}
                  className="focus-ring mb-0.5 flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-medium text-ink-soft transition hover:border-line-strong"
                >
                  <span className={cn('relative h-4 w-7 rounded-full transition', prorate ? 'bg-brand' : 'bg-line-strong')}>
                    <span className={cn('absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-all', prorate ? 'left-[14px]' : 'left-0.5')} />
                  </span>
                  Prorate by attendance
                </button>
                <Button onClick={() => void savePayroll()} disabled={payrollBusy || preview.length === 0}>
                  {payrollBusy ? 'Saving…' : monthPayslips.length > 0 ? 'Recalculate payroll' : 'Run payroll'}
                </Button>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <div className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">Gross</div>
                <div className="num mt-1 font-display text-[1.5rem] font-medium leading-none text-ink">{npr(Math.round(payrollTotals.gross))}</div>
              </div>
              <div className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">SSF employee</div>
                <div className="num mt-1 font-display text-[1.5rem] font-medium leading-none text-ink">{npr(Math.round(payrollTotals.ssfEmployee))}</div>
              </div>
              <div className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">Income tax</div>
                <div className="num mt-1 font-display text-[1.5rem] font-medium leading-none text-ink">{npr(Math.round(payrollTotals.tax))}</div>
              </div>
              <div className="rounded-xl border border-brand/30 bg-brand-soft p-3">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-brand">Net payable</div>
                <div className="num mt-1 font-display text-[1.5rem] font-medium leading-none text-ink">{npr(Math.round(payrollTotals.net))}</div>
              </div>
              <div className="rounded-xl border border-line bg-surface-2/50 p-3">
                <div className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">Employer SSF</div>
                <div className="num mt-1 font-display text-[1.5rem] font-medium leading-none text-ink">{npr(Math.round(payrollTotals.ssfEmployer))}</div>
              </div>
            </div>

            <div className="thin-scroll mt-5 overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-surface-2/50 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
                    <th className="px-4 py-2.5 font-medium">Staff</th>
                    <th className="px-3 py-2.5 font-medium">Days</th>
                    <th className="px-3 py-2.5 font-medium">Gross</th>
                    <th className="px-3 py-2.5 font-medium">SSF 11%</th>
                    <th className="px-3 py-2.5 font-medium">Tax</th>
                    <th className="px-4 py-2.5 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map(({ member, presentDays, pay }) => (
                    <tr key={member.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{member.name}</div>
                        <div className="mt-0.5 text-[10.5px] text-muted">{member.role} · {branchName(state, member.branchId)}</div>
                      </td>
                      <td className="num px-3 py-3 text-ink-soft">{presentDays}/{pay.workingDays}</td>
                      <td className="num px-3 py-3 text-ink-soft">{npr(Math.round(pay.gross))}</td>
                      <td className="num px-3 py-3 text-muted">− {npr(Math.round(pay.ssfEmployee))}</td>
                      <td className="num px-3 py-3 text-muted">− {npr(Math.round(pay.monthlyTax))}</td>
                      <td className="num px-4 py-3 text-right font-semibold text-ink">{npr(Math.round(pay.net))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              This is a statutory estimate for a single-location payroll, not a tax filing. Final TDS, SSF returns and any remote-area or couple rebates should be confirmed with your accountant.
            </p>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-[1.3rem] font-medium text-ink">Saved payslips</h2>
                <p className="mt-0.5 text-[11px] text-muted">Each payroll run stores one payslip per staff member, replacing that month's earlier run.</p>
              </div>
              <Badge tone={monthPayslips.length > 0 ? 'success' : 'neutral'}>{monthPayslips.length > 0 ? `${payrollMonth} saved` : 'Not saved yet'}</Badge>
            </div>
            {recentPayslips.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-muted">No payroll runs yet. Choose a month above and run payroll to save payslips.</div>
            ) : (
              <div className="thin-scroll overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-surface-2/50 font-mono text-[9.5px] uppercase tracking-[0.1em] text-muted">
                      <th className="px-4 py-2.5 font-medium">Month</th>
                      <th className="px-3 py-2.5 font-medium">Staff</th>
                      <th className="px-3 py-2.5 font-medium">Days</th>
                      <th className="px-3 py-2.5 font-medium">Gross</th>
                      <th className="px-3 py-2.5 font-medium">Deductions</th>
                      <th className="px-3 py-2.5 text-right font-medium">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentPayslips.map((p) => (
                      <tr key={p.id} className="border-b border-line/70 last:border-0">
                        <td className="px-4 py-2.5 font-mono text-[11px] text-ink-soft">{p.month}</td>
                        <td className="px-3 py-2.5 font-medium text-ink">{staffName(p.staffId)}</td>
                        <td className="num px-3 py-2.5 text-muted">{p.presentDays}/{p.workingDays}</td>
                        <td className="num px-3 py-2.5 text-ink-soft">{npr(Math.round(p.gross))}</td>
                        <td className="num px-3 py-2.5 text-muted">− {npr(Math.round(p.ssfEmployee + p.tax))}</td>
                        <td className="num px-3 py-2.5 text-right font-semibold text-ink">{npr(Math.round(p.net))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Add staff modal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Add staff member"
        subtitle="They will be available for attendance, rosters, leave and payroll"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => void save()} disabled={!name.trim() || !role.trim()}>Add to team</Button>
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
            <Field label="Monthly salary (NPR)" hint="Basic salary used for SSF and tax">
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

      {/* Leave request modal */}
      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Request leave"
        subtitle="Recorded as pending until an owner, admin or HR officer approves it."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setLeaveOpen(false)}>Cancel</Button>
            <Button onClick={() => void saveLeave()} disabled={leaveSaving || !leaveStaff || leaveDayCount <= 0}>
              {leaveSaving ? 'Saving…' : 'Submit request'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="Staff member">
              <Select value={leaveStaff} onChange={(e) => setLeaveStaff(e.target.value)}>
                {state.staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} · {s.role}</option>
                ))}
              </Select>
            </Field>
            <Field label="Leave type">
              <Select value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveRequest['type'])}>
                {LEAVE_TYPES.map((tp) => (
                  <option key={tp.id} value={tp.id}>{tp.label}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label="From">
              <Input type="date" value={leaveStart} onChange={(e) => { setLeaveStart(e.target.value); if (leaveEnd < e.target.value) setLeaveEnd(e.target.value) }} />
            </Field>
            <Field label="To" hint={leaveDayCount > 0 ? `${leaveDayCount} day${leaveDayCount === 1 ? '' : 's'} inclusive` : 'Choose a valid range'}>
              <Input type="date" value={leaveEnd} min={leaveStart} onChange={(e) => setLeaveEnd(e.target.value)} />
            </Field>
          </div>
          <Field label="Reason (optional)">
            <Input value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="e.g. Family function in Pokhara" maxLength={160} />
          </Field>
        </div>
      </Modal>
    </div>
  )
}
