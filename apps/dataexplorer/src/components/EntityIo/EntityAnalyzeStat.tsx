export function EntityAnalyzeStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-background/70 min-w-0 px-2 py-1.5">
      <p className="text-muted-foreground text-[10px] tracking-wide uppercase">{label}</p>
      <p className="mt-0.5 truncate font-mono text-sm font-medium tabular-nums" title={value}>
        {value}
      </p>
    </div>
  )
}
