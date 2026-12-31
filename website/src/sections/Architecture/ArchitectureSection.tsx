import { Cpu, Lock, Zap } from 'lucide-react';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

const METRICS = [
  {
    icon: Cpu,
    title: 'Single Native C# Helper',
    body: 'Replaces heavy background PowerShell polling with one 64-bit Win32/WinRT binary (ripple_helper.exe) over a single stdio pipe.',
  },
  {
    icon: Zap,
    title: '0% Idle CPU',
    body: 'Event-driven Core Audio COM callbacks, WMI brightness hooks, and on-demand stereo metering sleep completely when idle.',
  },
  {
    icon: Lock,
    title: 'Hardened Electron Fuses',
    body: 'Context isolation, sandboxed WebContentsView drawers, strict IPC validators, and ASAR integrity checks enabled in production.',
  },
];

const SHORTCUTS = [
  { keys: ['Ctrl', 'Shift', 'Space'], label: 'Toggle & focus Ripple' },
  {
    keys: ['Alt', 'Shift', 'V'],
    label: 'Launch Ripple Vision (Circle to Search)',
  },
  {
    keys: ['Ctrl', 'Alt', 'Space'],
    label: 'Hold for Ripple Lookup (or 3-finger hold)',
  },
  { keys: ['Ctrl', 'K'], label: 'Open website command palette' },
];

export function ArchitectureSection() {
  return (
    <Section surface="secondary">
      <Container size="wide">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            Engineered for Windows
          </p>
          <h2 className="type-h2 mt-2">Native speed under a fluid surface.</h2>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {METRICS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-6"
              >
                <Icon size={20} className="text-[var(--accent-primary)]" />
                <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-6 sm:p-8">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Keyboard-first controls
          </h3>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {SHORTCUTS.map((sc) => (
              <div
                key={sc.label}
                className="flex items-center justify-between gap-4 border-t border-[var(--border-subtle)]/70 pt-4"
              >
                <span className="text-sm text-[var(--text-secondary)]">
                  {sc.label}
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  {sc.keys.map((k) => (
                    <kbd key={k} className="kbd-key">
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </Section>
  );
}
