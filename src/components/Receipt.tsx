import { AlertTriangle, CheckCircle2, Printer } from 'lucide-react'
import { Button, Modal } from './ui'
import { formatBS, formatDate, formatTime, npr, PAYMENT_LABELS } from '../lib/format'
import { useWorkspace } from '../lib/store'
import type { Invoice, WorkspaceState } from '../lib/types'

export function ReceiptContent({ invoice, state }: { invoice: Invoice; state: WorkspaceState }) {
  const branch = state.branches.find((b) => b.id === invoice.branchId)
  const vatPct = Math.round(state.settings.vatRate * 100)
  return (
    <div className="print-area mx-auto w-full max-w-[340px] rounded-xl border border-[#dfe5df] bg-white p-5 font-sans text-[#16211b]">
      <div className="text-center">
        <div className="font-display text-[15px] font-bold tracking-tight">{state.org.name}</div>
        <div className="mt-1 text-[10px] leading-relaxed text-[#5d6b62]">
          {branch?.address ?? state.org.address}
          <br />
          {branch?.phone ?? state.org.phone} · PAN/VAT {state.org.panVat}
        </div>
      </div>

      <div className="my-3 border-t border-dashed border-[#c9d2ca]" />

      <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
        <span className="text-[#5d6b62]">Bill no.</span>
        <span className="text-right font-semibold">{invoice.number}</span>
        <span className="text-[#5d6b62]">Date</span>
        <span className="text-right">
          {formatBS(invoice.date)} · {formatDate(invoice.date, { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
        <span className="text-[#5d6b62]">Time</span>
        <span className="text-right">{formatTime(invoice.date)}</span>
        <span className="text-[#5d6b62]">Branch</span>
        <span className="text-right">{branch?.name ?? '—'}</span>
        {(invoice.orderType || invoice.tableId) && (
          <>
            <span className="text-[#5d6b62]">Order</span>
            <span className="text-right">
              {invoice.orderType ?? 'Counter'}
              {invoice.tableId ? ` · ${invoice.tableId.replace('t-', 'Table ')}` : ''}
            </span>
          </>
        )}
        {invoice.customerName && (
          <>
            <span className="text-[#5d6b62]">Customer</span>
            <span className="text-right">{invoice.customerName}</span>
          </>
        )}
        {invoice.staffName && (
          <>
            <span className="text-[#5d6b62]">Billed by</span>
            <span className="text-right">{invoice.staffName}</span>
          </>
        )}
      </div>

      <div className="my-3 border-t border-dashed border-[#c9d2ca]" />

      <div className="space-y-1.5 text-[11px]">
        {invoice.lines.map((l) => (
          <div key={`${l.itemId}-${l.name}`} className="flex items-start justify-between gap-2">
            <span className="min-w-0">
              <span className="num text-[#5d6b62]">{l.qty} × </span>
              {l.name}
            </span>
            <span className="num shrink-0 font-medium">{npr(l.qty * l.price, true)}</span>
          </div>
        ))}
      </div>

      <div className="my-3 border-t border-dashed border-[#c9d2ca]" />

      <div className="space-y-1 text-[11px]">
        <div className="flex justify-between">
          <span className="text-[#5d6b62]">Subtotal</span>
          <span className="num">{npr(invoice.subtotal, true)}</span>
        </div>
        {invoice.discount > 0 && (
          <div className="flex justify-between">
            <span className="text-[#5d6b62]">Discount</span>
            <span className="num">− {npr(invoice.discount, true)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="text-[#5d6b62]">VAT {vatPct}%</span>
          <span className="num">{npr(invoice.vat, true)}</span>
        </div>
        <div className="mt-1 flex justify-between border-t border-[#c9d2ca] pt-1.5 font-display text-[15px] font-bold">
          <span>Total</span>
          <span className="num">{npr(invoice.total, true)}</span>
        </div>
        {invoice.tenders && invoice.tenders.length > 1 ? (
          <>
            <div className="flex justify-between pt-0.5">
              <span className="text-[#5d6b62]">Paid via</span>
              <span className="font-medium">Split payment</span>
            </div>
            {invoice.tenders.map((t, i) => (
              <div key={i} className="flex justify-between text-[10px] text-[#5d6b62]">
                <span className="pl-2">{PAYMENT_LABELS[t.method]}</span>
                <span className="num">{npr(t.amount, true)}</span>
              </div>
            ))}
          </>
        ) : (
          <div className="flex justify-between pt-0.5">
            <span className="text-[#5d6b62]">Paid via</span>
            <span className="font-medium">{PAYMENT_LABELS[invoice.paymentMethod]}</span>
          </div>
        )}
        {invoice.status === 'credit' && (
          <div className="flex justify-between font-medium text-[#a85a08]">
            <span>Udhaaro (credit)</span>
            <span className="num">
              {npr(invoice.tenders ? invoice.tenders.filter((t) => t.method === 'credit').reduce((a, t) => a + t.amount, 0) : invoice.total, true)}
            </span>
          </div>
        )}
      </div>

      <div className="my-3 border-t border-dashed border-[#c9d2ca]" />

      <div className="flex items-center justify-between text-[9px] text-[#5d6b62]">
        <span className="flex items-center gap-1">
          {invoice.cbmsSynced ? (
            <>
              <CheckCircle2 className="size-3 text-[#15803d]" /> CBMS synced
            </>
          ) : (
            <>
              <AlertTriangle className="size-3 text-[#a85a08]" /> CBMS pending
            </>
          )}
        </span>
        {invoice.pendingSync && <span className="font-medium text-[#a85a08]">Offline · queued</span>}
      </div>

      <div className="mt-3 text-center text-[10px] leading-relaxed">
        <div className="font-medium">{state.settings.receiptFooter}</div>
        <div className="mt-1 text-[8.5px] text-[#7d8b82]">Powered by Khatalaya</div>
      </div>
    </div>
  )
}

export function ReceiptModal({ invoice, onClose }: { invoice: Invoice | null; onClose: () => void }) {
  const { state } = useWorkspace()
  if (!invoice || !state) return null
  return (
    <Modal
      open={Boolean(invoice)}
      onClose={onClose}
      title="Receipt"
      subtitle={invoice.number}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="size-4" /> Print receipt
          </Button>
          <Button onClick={onClose}>Done</Button>
        </>
      }
    >
      <ReceiptContent invoice={invoice} state={state} />
    </Modal>
  )
}
