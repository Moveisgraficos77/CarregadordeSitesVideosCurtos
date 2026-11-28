export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-lg" />
      {!compact && (
        <div className="leading-tight">
          <div className="font-display text-lg font-bold tracking-tight brand-text">NEXORA</div>
          <div className="text-[10px] uppercase tracking-[0.18em] text-white/40">Todo vídeo. Um só lugar.</div>
        </div>
      )}
    </div>
  )
}
