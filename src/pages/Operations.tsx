import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import {
  AppointmentsBoard,
  ClassesBoard,
  ExpiryBoard,
  KdsBoard,
  MembershipsBoard,
  OrdersPanel,
  ReordersBoard,
  RoomsBoard,
  StaysBoard,
  TablesBoard,
} from '../components/ops'
import { Button, PageHeader, SegmentedTabs } from '../components/ui'
import { translate } from '../lib/i18n'
import {
  bookingsForToday,
  branchName,
  expiryStatus,
  kdsTickets,
  lowStockRows,
  membershipCounts,
  stockRows,
} from '../lib/selectors'
import { useWorkspace } from '../lib/store'
import type { VerticalId } from '../lib/types'

const SUBTITLES: Record<VerticalId, string> = {
  restaurant: 'Kitchen tickets, floor map and order history in one place.',
  retail: 'Sales log and reorder suggestions for the counter.',
  pharmacy: 'Expiry radar, batch stock and dispense history.',
  salon: 'Today’s chairs, stylists, bookings and bills.',
  gym: 'Memberships, classes and renewals.',
  hotel: 'Room board, stays and guest charges.',
}

const DEFAULT_TAB: Record<VerticalId, string> = {
  restaurant: 'kds',
  retail: 'orders',
  pharmacy: 'expiry',
  salon: 'appointments',
  gym: 'memberships',
  hotel: 'rooms',
}

export default function Operations() {
  const { state, vertical } = useWorkspace()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState(() => {
    const fromUrl = searchParams.get('tab')
    return fromUrl ?? (state ? DEFAULT_TAB[state.verticalId] : 'orders')
  })

  useEffect(() => {
    if (!state) return
    setTab((current) => (searchParams.get('tab') ?? (current || DEFAULT_TAB[state.verticalId])))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.verticalId])

  if (!state || !vertical) return null

  const lang = state.settings.lang
  const t = (key: string) => translate(lang, key)
  const branchLabel = state.currentBranchId === 'all' ? t('app.branch.all') : branchName(state, state.currentBranchId)
  const today = bookingsForToday(state)
  const invoicesToday = state.invoices.filter(
    (i) =>
      (state.currentBranchId === 'all' || i.branchId === state.currentBranchId) &&
      new Date(i.date).toDateString() === new Date().toDateString(),
  )
  const rows = stockRows(state)

  const tabs = useMemo(() => {
    switch (vertical.id) {
      case 'restaurant':
        return [
          { value: 'kds', label: 'Kitchen display', count: kdsTickets(state, state.currentBranchId).length },
          { value: 'tables', label: 'Tables', count: state.tables.length },
          { value: 'orders', label: 'Order history', count: invoicesToday.length },
        ]
      case 'retail':
        return [
          { value: 'orders', label: 'Sales log', count: invoicesToday.length },
          { value: 'reorders', label: 'Reorder list', count: lowStockRows(rows).length },
        ]
      case 'pharmacy':
        return [
          { value: 'expiry', label: 'Expiry & batches', count: rows.filter((r) => r.expiryDate && expiryStatus(r.expiryDate).tone !== 'ok').length },
          { value: 'orders', label: 'Dispense log', count: invoicesToday.length },
        ]
      case 'salon':
        return [
          { value: 'appointments', label: 'Appointments', count: today.filter((b) => b.kind === 'appointment').length },
          { value: 'orders', label: 'Bills', count: invoicesToday.length },
        ]
      case 'gym':
        return [
          { value: 'memberships', label: 'Memberships', count: membershipCounts(state.customers).total },
          { value: 'classes', label: 'Classes', count: today.filter((b) => b.kind === 'class').length },
          { value: 'orders', label: 'Bills', count: invoicesToday.length },
        ]
      case 'hotel':
        return [
          { value: 'rooms', label: 'Rooms', count: state.rooms.length },
          { value: 'bookings', label: 'Stays', count: today.filter((b) => b.kind === 'stay').length },
          { value: 'orders', label: 'Bills', count: invoicesToday.length },
        ]
    }
  }, [state, vertical, rows, today, invoicesToday.length])

  const changeTab = (next: string) => {
    setTab(next)
    setSearchParams(next === DEFAULT_TAB[vertical.id] ? {} : { tab: next }, { replace: true })
  }

  const orderTitle = vertical.id === 'restaurant' ? 'Order history' : vertical.id === 'pharmacy' ? 'Dispense log' : vertical.id === 'retail' ? 'Sales log' : 'Bills'

  return (
    <div>
      <PageHeader
        eyebrow={`${vertical.name} · ${branchLabel}`}
        title={vertical.operationsLabel}
        subtitle={SUBTITLES[vertical.id]}
        actions={
          <Link to="/app/pos">
            <Button size="md">
              <Plus className="size-4" /> {t('app.newSale')}
            </Button>
          </Link>
        }
      />

      <SegmentedTabs tabs={tabs} value={tab} onChange={changeTab} />

      {tab === 'kds' && <KdsBoard />}
      {tab === 'tables' && <TablesBoard />}
      {tab === 'appointments' && <AppointmentsBoard />}
      {tab === 'rooms' && <RoomsBoard />}
      {tab === 'bookings' && <StaysBoard />}
      {tab === 'memberships' && <MembershipsBoard />}
      {tab === 'classes' && <ClassesBoard />}
      {tab === 'expiry' && <ExpiryBoard />}
      {tab === 'reorders' && <ReordersBoard />}
      {tab === 'orders' && <OrdersPanel title={orderTitle} />}
    </div>
  )
}
