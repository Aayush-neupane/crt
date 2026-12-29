import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Logo } from './Logo'

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
}: {
  eyebrow: string
  title: ReactNode
  description?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <aside className="paper-noise relative hidden w-[43%] max-w-[560px] shrink-0 flex-col justify-between overflow-hidden bg-sidebar px-12 py-11 text-sidebar-ink lg:flex">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(560px_380px_at_15%_0%,rgba(241,181,63,0.16),transparent_64%)]" aria-hidden="true" />
        <div className="ledger-lines pointer-events-none absolute inset-0 opacity-[0.07]" aria-hidden="true" />
        <div className="relative flex items-center justify-between">
          <Link to="/" className="focus-ring rounded-lg" aria-label="Khatalaya home">
            <Logo tone="sidebar" />
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-sidebar-muted">Nepal · 2083 BS</span>
        </div>

        <div className="relative">
          <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-lime">One roof · Six trades</div>
          <h2 className="mt-5 max-w-[400px] pb-2 font-display text-[clamp(2.6rem,3.6vw,3.4rem)] font-medium leading-[1.0] tracking-[-0.025em] text-white">
            Every hisab, <span className="font-normal italic text-lime">under one roof.</span>
          </h2>
          <p className="mt-5 max-w-[340px] text-[13px] leading-relaxed text-sidebar-muted">
            Billing, stock, VAT, khata and staff for Nepali businesses. From a single counter to a chain of branches.
          </p>
          <div className="mt-10 border-t border-white/10">
            {[
              ['01', '13% VAT invoices and IRD CBMS sync'],
              ['02', 'Offline POS that reconciles when the line returns'],
              ['03', 'Six trades sharing one clean ledger'],
            ].map(([n, text]) => (
              <div key={n} className="flex items-baseline gap-4 border-b border-white/10 py-3.5">
                <span className="font-mono text-[10px] text-lime/80">{n}</span>
                <span className="text-[13px] text-sidebar-ink/90">{text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-sidebar-muted">
          <span>Kathmandu · Asia/Kathmandu</span>
          <span>NPR · 13% VAT</span>
        </div>
        <div className="pointer-events-none absolute -bottom-16 -right-16 size-64 rounded-full border border-white/[0.06]" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-6 -right-6 size-40 rounded-full border border-lime/10" aria-hidden="true" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[68px] items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link to="/" className="focus-ring rounded-lg lg:hidden" aria-label="Khatalaya home">
            <Logo />
          </Link>
          <Link
            to="/"
            className="focus-ring ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted transition hover:text-ink"
          >
            <ArrowLeft className="size-3.5" /> Back to website
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center px-5 pb-14 pt-6 sm:px-8 lg:px-12">
          <div className="w-full max-w-[390px]">
            <div className="eyebrow mb-3">{eyebrow}</div>
            <h1 className="font-display text-[2.35rem] font-normal leading-[1.03] tracking-[-0.01em] text-ink">{title}</h1>
            {description && <p className="mt-3 text-[13px] leading-relaxed text-muted">{description}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-7 border-t border-line pt-5 text-center text-[13px] text-muted">{footer}</div>}
          </div>
        </main>

        <footer className="px-5 pb-6 text-center font-mono text-[10px] uppercase tracking-[0.1em] text-muted sm:px-8 lg:px-12">
          © {new Date().getFullYear()} Khatalaya · Built in Nepal
        </footer>
      </div>
    </div>
  )
}
