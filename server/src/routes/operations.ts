import { Hono } from 'hono'
import {
  PERMISSIONS,
  orgAuth,
  requireMember,
  requireRole,
  type AppEnv,
} from '../auth'
import {
  addBooking,
  addCustomer,
  addExpense,
  addLeave,
  addStaff,
  adjustStock,
  createItem,
  deleteItem,
  paySupplier,
  receivePurchase,
  recordCreditPayment,
  renewMembership,
  runPayroll,
  sendReminder,
  setBookingStatus,
  setLeaveStatus,
  toggleAttendance,
  updateItem,
  updateRoomStatus,
  updateTableStatus,
} from '../domain'
import { badRequest, parseBody } from '../http'
import {
  bookingSchema,
  bookingStatusSchema,
  customerCreateSchema,
  customerPaymentSchema,
  expenseSchema,
  itemSchema,
  itemUpdateSchema,
  leaveCreateSchema,
  leaveStatusSchema,
  membershipRenewSchema,
  payrollRunSchema,
  purchaseSchema,
  reminderSchema,
  roomStatusSchema,
  staffCreateSchema,
  stockAdjustSchema,
  supplierPaySchema,
  tableStatusSchema,
} from '../validation'
import { snapshotResponse, type Deps } from './shared'

export function operationsRoutes({ db, config }: Deps) {
  const app = new Hono<AppEnv>()

  /* Inventory, purchases & suppliers */
  app.post('/inventory/:refId/adjust', requireMember, requireRole(...PERMISSIONS.inventory), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, stockAdjustSchema)
    adjustStock(db, auth, c.req.param('refId'), body)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.post('/purchases', requireMember, requireRole(...PERMISSIONS.purchases), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, purchaseSchema)
    const purchase = receivePurchase(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, { purchase })
  })

  app.post('/suppliers/:id/pay', requireMember, requireRole(...PERMISSIONS.purchases, ...PERMISSIONS.accounting), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, supplierPaySchema)
    paySupplier(db, auth, c.req.param('id'), body)
    return snapshotResponse(c, db, auth.orgId)
  })

  /* Catalogue */
  app.post('/items', requireMember, requireRole(...PERMISSIONS.catalogue), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, itemSchema)
    const result = createItem(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, result)
  })

  app.patch('/items/:id', requireMember, requireRole(...PERMISSIONS.catalogue), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, itemUpdateSchema)
    updateItem(db, auth, c.req.param('id'), body)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.delete('/items/:id', requireMember, requireRole(...PERMISSIONS.catalogue), (c) => {
    const auth = orgAuth(c)
    deleteItem(db, auth, c.req.param('id'))
    return snapshotResponse(c, db, auth.orgId)
  })

  /* Customers & khata */
  app.post('/customers', requireMember, requireRole(...PERMISSIONS.customers), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, customerCreateSchema)
    const result = addCustomer(db, auth, {
      ...body,
      email: body.email || undefined,
    })
    return snapshotResponse(c, db, auth.orgId, result)
  })

  app.post('/customers/:id/payments', requireMember, requireRole(...PERMISSIONS.customers), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, customerPaymentSchema)
    recordCreditPayment(db, auth, c.req.param('id'), body)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.post('/customers/:id/reminders', requireMember, requireRole(...PERMISSIONS.customers), async (c) => {
    const auth = orgAuth(c)
    let raw: unknown = {}
    try {
      raw = await c.req.json()
    } catch {
      raw = {}
    }
    const parsed = reminderSchema.safeParse(raw ?? {})
    if (!parsed.success) throw badRequest('Invalid reminder request.', 'VALIDATION_ERROR')
    const result = await sendReminder(db, config, auth, c.req.param('id'), parsed.data.channel)
    return snapshotResponse(c, db, auth.orgId, { reminder: result })
  })

  app.post('/customers/:id/membership/renew', requireMember, requireRole(...PERMISSIONS.customers), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, membershipRenewSchema)
    const result = renewMembership(db, auth, c.req.param('id'), body.days ?? 30)
    return snapshotResponse(c, db, auth.orgId, result)
  })

  /* Staff */
  app.post('/staff', requireMember, requireRole(...PERMISSIONS.hr), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, staffCreateSchema)
    const result = addStaff(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, result)
  })

  app.post('/staff/:id/attendance/toggle', requireMember, requireRole(...PERMISSIONS.hr), (c) => {
    const auth = orgAuth(c)
    const result = toggleAttendance(db, auth, c.req.param('id'))
    return snapshotResponse(c, db, auth.orgId, result)
  })

  app.post('/staff/leave', requireMember, requireRole(...PERMISSIONS.hr), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, leaveCreateSchema)
    const result = addLeave(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, result)
  })

  app.patch('/staff/leave/:id', requireMember, requireRole(...PERMISSIONS.hr), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, leaveStatusSchema)
    const result = setLeaveStatus(db, auth, c.req.param('id'), body.status)
    return snapshotResponse(c, db, auth.orgId, result)
  })

  app.post('/staff/payroll/run', requireMember, requireRole(...PERMISSIONS.hr), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, payrollRunSchema)
    const payroll = runPayroll(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, { payroll })
  })

  /* Bookings, tables & rooms */
  app.post('/bookings', requireMember, requireRole(...PERMISSIONS.operations), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, bookingSchema)
    const result = addBooking(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, result)
  })

  app.patch('/bookings/:id/status', requireMember, requireRole(...PERMISSIONS.operations), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, bookingStatusSchema)
    setBookingStatus(db, auth, c.req.param('id'), body.status)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.patch('/tables/:id', requireMember, requireRole(...PERMISSIONS.operations), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, tableStatusSchema)
    updateTableStatus(db, auth, c.req.param('id'), body.status)
    return snapshotResponse(c, db, auth.orgId)
  })

  app.patch('/rooms/:id', requireMember, requireRole(...PERMISSIONS.operations), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, roomStatusSchema)
    updateRoomStatus(db, auth, c.req.param('id'), body.status)
    return snapshotResponse(c, db, auth.orgId)
  })

  /* Expenses */
  app.post('/expenses', requireMember, requireRole(...PERMISSIONS.accounting), async (c) => {
    const auth = orgAuth(c)
    const body = await parseBody(c, expenseSchema)
    const result = addExpense(db, auth, body)
    return snapshotResponse(c, db, auth.orgId, result)
  })

  return app
}
