export function EmptyDetail({ message }: { message: string }) {
  return (
    <div className="border-border/60 bg-muted/10 flex h-full min-h-[12rem] items-center justify-center rounded-md border border-dashed px-6">
      <p className="text-muted-foreground text-center text-xs leading-relaxed">{message}</p>
    </div>
  )
}
