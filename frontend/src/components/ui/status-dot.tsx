import { cn } from '@/lib/utils';

type Tone = 'online' | 'warning' | 'alarm' | 'offline';

const TONE_CLASSES: Record<Tone, string> = {
  online: 'bg-success shadow-[0_0_8px_2px] shadow-success/60',
  warning: 'bg-warning shadow-[0_0_8px_2px] shadow-warning/60',
  alarm: 'bg-destructive shadow-[0_0_8px_2px] shadow-destructive/60',
  offline: 'bg-muted-foreground/50 shadow-none',
};

const TONE_BY_STATUS: Record<string, Tone> = {
  ONLINE: 'online',
  ACTIVE: 'alarm',
  ALARM: 'alarm',
  ERROR: 'alarm',
  CRITICAL: 'alarm',
  WARNING: 'warning',
  OFFLINE: 'offline',
  UNKNOWN: 'offline',
};

interface StatusDotProps {
  status: string;
  pulse?: boolean;
  className?: string;
}

/** Небольшой светящийся индикатор состояния — визуальный акцент "приборной панели". */
export function StatusDot({ status, pulse = true, className }: StatusDotProps) {
  const tone = TONE_BY_STATUS[status] ?? 'offline';
  const isLive = tone === 'online' || tone === 'alarm';

  return (
    <span className={cn('relative inline-flex h-2 w-2 shrink-0 rounded-full', TONE_CLASSES[tone], className)}>
      {pulse && isLive && (
        <span className={cn('absolute inset-0 inline-flex h-full w-full animate-ping rounded-full opacity-75', TONE_CLASSES[tone])} />
      )}
    </span>
  );
}
