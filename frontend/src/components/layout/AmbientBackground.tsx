/** Soft drifting glows behind the whole app. Purely decorative. */
export function AmbientBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-40 left-1/2 h-[34rem] w-[34rem] -translate-x-1/2 animate-float rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="absolute -right-40 top-1/3 h-[28rem] w-[28rem] animate-float rounded-full bg-fuchsia-600/15 blur-[120px] [animation-delay:-6s]" />
      <div className="absolute -bottom-40 -left-32 h-[26rem] w-[26rem] animate-float rounded-full bg-indigo-600/15 blur-[120px] [animation-delay:-3s]" />
    </div>
  );
}
