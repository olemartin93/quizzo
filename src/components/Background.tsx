/** Slowly drifting colour blobs behind every screen. */
export function Background() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-night-950">
      <div className="absolute -top-1/4 -left-1/4 size-[70vmax] animate-blob rounded-full bg-brand-500/25 blur-[120px]" />
      <div className="absolute top-1/3 -right-1/4 size-[60vmax] animate-blob rounded-full bg-accent-500/20 blur-[120px] [animation-delay:-6s]" />
      <div className="absolute -bottom-1/3 left-1/4 size-[55vmax] animate-blob rounded-full bg-mint-400/15 blur-[120px] [animation-delay:-12s]" />
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255,255,255,0.9) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
}
