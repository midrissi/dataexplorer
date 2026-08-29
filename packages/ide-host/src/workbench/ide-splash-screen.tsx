import { cn } from '@4d/ui'
import { Code2 } from 'lucide-react'
import { useIdeTranslation } from '../i18n/provider'

/**
 * Full-window splash while the extension host starts or a project session restores.
 */
export function IdeSplashScreen({
  messageKey = 'splash.restoring',
}: {
  messageKey?: 'splash.starting' | 'splash.restoring' | 'splash.opening'
}) {
  const { t } = useIdeTranslation()
  const hintKey =
    messageKey === 'splash.starting'
      ? 'splash.hintStarting'
      : messageKey === 'splash.opening'
        ? 'splash.hintOpening'
        : 'splash.hintRestoring'

  return (
    <div
      className="splash-root relative flex h-screen flex-col items-center justify-center overflow-hidden bg-background px-6 text-foreground"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={`${t('app.title')} — ${t(messageKey)}`}
    >
      {/* Atmosphere */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="splash-glow-a absolute -top-40 left-1/2 size-[42rem] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl" />
        <div className="splash-glow-b absolute right-[-12%] bottom-[-18%] size-[28rem] rounded-full bg-muted-foreground/[0.06] blur-3xl" />
        <div className="splash-glow-c absolute top-1/3 left-[-8%] size-72 rounded-full bg-primary/[0.06] blur-3xl" />
        <div
          className={cn(
            'absolute inset-0 opacity-[0.4]',
            'bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)]',
            'bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_72%)]'
          )}
        />
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-border/70 to-transparent" />
      </div>

      {/* Soft workbench silhouette */}
      <div
        className="splash-chrome pointer-events-none absolute inset-x-8 top-10 mx-auto hidden max-w-3xl opacity-40 sm:block"
        aria-hidden
      >
        <div className="flex h-7 items-center gap-1.5 rounded-t-lg border border-border/60 bg-muted/30 px-2.5 backdrop-blur-sm">
          <span className="size-1.5 rounded-full bg-muted-foreground/35" />
          <span className="size-1.5 rounded-full bg-muted-foreground/25" />
          <span className="size-1.5 rounded-full bg-muted-foreground/20" />
          <span className="ml-3 h-3 w-24 rounded-sm bg-muted-foreground/15" />
          <span className="h-3 w-16 rounded-sm bg-muted-foreground/10" />
        </div>
        <div className="flex h-28 overflow-hidden rounded-b-lg border border-border/50 border-t-0 bg-muted/15">
          <div className="w-10 shrink-0 border-border/40 border-r bg-muted/25" />
          <div className="w-28 shrink-0 space-y-1.5 border-border/40 border-r bg-background/40 p-2">
            <div className="h-1.5 w-16 rounded-full bg-muted-foreground/20" />
            <div className="h-1.5 w-12 rounded-full bg-muted-foreground/12" />
            <div className="h-1.5 w-14 rounded-full bg-muted-foreground/12" />
          </div>
          <div className="min-w-0 flex-1 space-y-2 p-3">
            <div className="h-1.5 w-[72%] rounded-full bg-muted-foreground/15" />
            <div className="h-1.5 w-[58%] rounded-full bg-muted-foreground/10" />
            <div className="h-1.5 w-[64%] rounded-full bg-primary/20" />
            <div className="h-1.5 w-[40%] rounded-full bg-muted-foreground/10" />
          </div>
        </div>
      </div>

      <div className="splash-content relative flex flex-col items-center gap-6">
        <div className="splash-mark relative flex size-20 items-center justify-center">
          <span className="splash-ring absolute inset-0 rounded-[1.35rem] border border-primary/20" />
          <span className="splash-ring-delayed absolute -inset-2 rounded-[1.65rem] border border-primary/10" />
          <div
            className={cn(
              'relative flex size-16 items-center justify-center rounded-2xl',
              'border border-primary/30 bg-gradient-to-br from-primary/15 via-primary/5 to-transparent',
              'text-primary shadow-md shadow-primary/20'
            )}
          >
            <Code2 className="splash-icon size-7" aria-hidden />
          </div>
        </div>
        <div className="splash-copy flex flex-col items-center gap-2 text-center">
          <p className="font-semibold text-2xl tracking-tight">{t('app.title')}</p>
          <p className="flex items-center gap-1.5 text-muted-foreground text-sm">
            <span>{t(messageKey)}</span>
            <span className="splash-caret inline-block h-3.5 w-px bg-primary/70" aria-hidden />
          </p>
          <p className="max-w-xs text-balance text-muted-foreground/80 text-xs leading-relaxed">
            {t(hintKey)}
          </p>
        </div>

        <div
          className="splash-progress relative h-1 w-44 overflow-hidden rounded-full bg-muted"
          aria-hidden
        >
          <div className="splash-progress-bar absolute inset-y-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent" />
          <div className="splash-progress-glow absolute inset-y-0 w-1/3 rounded-full bg-primary/40 blur-sm" />
        </div>
      </div>

      <style>{`
        .splash-root {
          --splash-ease: cubic-bezier(0.22, 1, 0.36, 1);
        }

        .splash-glow-a {
          animation: splash-drift 9s ease-in-out infinite alternate;
        }
        .splash-glow-b {
          animation: splash-drift 11s ease-in-out infinite alternate-reverse;
        }
        .splash-glow-c {
          animation: splash-drift 13s ease-in-out infinite alternate;
        }

        .splash-chrome {
          animation: splash-fade-up 0.9s var(--splash-ease) both;
        }

        .splash-content {
          animation: splash-fade-up 0.7s var(--splash-ease) 0.08s both;
        }

        .splash-ring {
          animation: splash-pulse-ring 2.4s var(--splash-ease) infinite;
        }
        .splash-ring-delayed {
          animation: splash-pulse-ring 2.4s var(--splash-ease) 0.55s infinite;
        }

        .splash-icon {
          animation: splash-icon-breathe 2.8s ease-in-out infinite;
        }

        .splash-caret {
          animation: splash-blink 1.1s steps(1, end) infinite;
        }

        .splash-progress-bar {
          animation: splash-indeterminate 1.35s ease-in-out infinite;
        }
        .splash-progress-glow {
          animation: splash-indeterminate 1.35s ease-in-out 0.12s infinite;
        }

        @keyframes splash-fade-up {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes splash-drift {
          from { transform: translate3d(0, 0, 0) scale(1); }
          to { transform: translate3d(2%, 3%, 0) scale(1.06); }
        }
        @keyframes splash-pulse-ring {
          0% { opacity: 0.55; transform: scale(0.92); }
          70% { opacity: 0; transform: scale(1.12); }
          100% { opacity: 0; transform: scale(1.12); }
        }
        @keyframes splash-icon-breathe {
          0%, 100% { opacity: 0.85; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.04); }
        }
        @keyframes splash-blink {
          0%, 45% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
        @keyframes splash-indeterminate {
          0% { transform: translateX(-120%); }
          100% { transform: translateX(280%); }
        }

        @media (prefers-reduced-motion: reduce) {
          .splash-glow-a,
          .splash-glow-b,
          .splash-glow-c,
          .splash-chrome,
          .splash-content,
          .splash-ring,
          .splash-ring-delayed,
          .splash-icon,
          .splash-caret,
          .splash-progress-bar,
          .splash-progress-glow {
            animation: none !important;
          }
          .splash-chrome,
          .splash-content {
            opacity: 1;
            transform: none;
          }
          .splash-progress-bar {
            left: 25%;
            width: 50%;
            transform: none;
            opacity: 0.85;
          }
          .splash-progress-glow {
            display: none;
          }
        }
      `}</style>
    </div>
  )
}
