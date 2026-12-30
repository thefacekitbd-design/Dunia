import React from 'react';
import { BookOpen, Calculator, CheckSquare, ShieldCheck, Wallet } from 'lucide-react';

interface SignedOutScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

export const SignedOutScreen: React.FC<SignedOutScreenProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col justify-between px-6 py-10 md:px-12">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-8 border-b border-ledger pb-5">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <img src="/logo.png" alt="Dunia logo" className="h-9 w-9 shrink-0 object-contain" />
          <span className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Dunia
          </span>
        </div>
        <span className="text-xs text-ink-muted whitespace-nowrap shrink-0">
          Personal Ledger &amp; Daily Journal
        </span>
      </header>

      <main className="mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-12 py-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="text-xs font-medium text-ledger-green tracking-wide">
            Deen &amp; Dunya · Bangladeshi Taka (৳)
          </p>
          <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight text-ink sm:text-5xl">
            One calm ledger for your Islamic life and every Taka.
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-ink-muted">
            Track Income, Savings, Loans Given, Loans From Others, Fixed &amp; Current Assets alongside
            Cost vs. Income, Cash Outflow, 5 daily prayers (Masjid or Home) with silent countdown
            alerts, daily Muhasabah deeds, Quran time, Hifz, tasks with rewards, and opportunity cost
            projections.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-ledger pt-6 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Wallet className="mt-0.5 h-4 w-4 text-ledger-green shrink-0" />
              <div>
                <p className="text-sm font-medium text-ink">Six-class balance sheet</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Income, savings, loans, fixed &amp; current assets with live Net Worth.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BookOpen className="mt-0.5 h-4 w-4 text-ledger-green shrink-0" />
              <div>
                <p className="text-sm font-medium text-ink">Daily Islamic progress</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Salah (Masjid/Home), Quran timer, Hifz verses, and Muhasabah deeds.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckSquare className="mt-0.5 h-4 w-4 text-ledger-green shrink-0" />
              <div>
                <p className="text-sm font-medium text-ink">Tasks, reminders &amp; rewards</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Custom reminders and streaks tied directly to savings rewards.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calculator className="mt-0.5 h-4 w-4 text-ledger-green shrink-0" />
              <div>
                <p className="text-sm font-medium text-ink">Opportunity cost charts</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  See how skipping small daily expenses compounds over years.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-lg border border-ledger bg-sheet p-8">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Connect Google Drive
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Dunia stores your data exclusively inside a single private file named{' '}
              <span className="font-mono text-xs text-ink">dunia-ledger-data.json</span> in your
              own Google Drive. It never reads any other file in your Drive.
            </p>

            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-md border border-[#747775]/40 bg-white px-4 py-2.5 text-sm font-medium text-[#1F1F1F] hover:bg-[#F7F8F8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ledger-green disabled:opacity-60"
            >
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="h-5 w-5 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
              <span className="whitespace-nowrap">
                {isSigningIn ? 'Connecting Google Drive...' : 'Sign in with Google'}
              </span>
            </button>

            {notice && (
              <p className="mt-4 rounded-md bg-ledger-amber-soft px-3 py-2 text-xs text-ledger-amber">
                {notice}
              </p>
            )}

            <div className="mt-6 flex items-start gap-2.5 border-t border-ledger pt-4 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 text-ledger-green shrink-0" />
              <p>
                Access tokens remain strictly in browser memory for your active session and are
                cleared automatically when you sign out.
              </p>
            </div>
          </div>
        </div>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between border-t border-ledger pt-5 text-xs text-ink-muted">
        <span>Dunia</span>
        <span>Private Google Drive storage · BDT (৳)</span>
      </footer>
    </div>
  );
};
