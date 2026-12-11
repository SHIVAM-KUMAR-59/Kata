/** Faint white glows on black behind the whole app. Purely decorative. */
export function AmbientBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-40 left-1/2 h-[34rem] w-[34rem] -translate-x-1/2 animate-float rounded-full bg-white/[0.06] blur-[140px]" />
      <div className="absolute -right-40 top-1/3 h-[28rem] w-[28rem] animate-float rounded-full bg-white/[0.04] blur-[140px] [animation-delay:-6s]" />
      <div className="absolute -bottom-40 -left-32 h-[26rem] w-[26rem] animate-float rounded-full bg-white/[0.04] blur-[140px] [animation-delay:-3s]" />
    </div>
  );
}
