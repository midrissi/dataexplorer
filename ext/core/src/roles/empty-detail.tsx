export function EmptyDetail({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-[12rem] items-center justify-center rounded-md border border-border/60 border-dashed bg-muted/10 px-6">
      <p className="text-center text-muted-foreground text-xs leading-relaxed">{message}</p>
    </div>
  )
}
