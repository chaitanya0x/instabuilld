export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[linear-gradient(160deg,#090d22_0%,#0b1026_30%,#0c0c21_62%,#07111f_100%)]"
    >
      {/* Large sweeping multi-color aurora pools visible throughout scroll */}
      <div
        className="aurora-orb-a absolute -left-[12%] -top-[10%] h-[58vw] max-h-[760px] w-[58vw] max-w-[760px] rounded-full opacity-55 blur-[110px]"
        style={{
          background:
            'radial-gradient(circle, rgba(34,211,238,0.42) 0%, rgba(59,130,246,0.28) 42%, transparent 72%)',
        }}
      />
      <div
        className="aurora-orb-b absolute -right-[14%] -top-[6%] h-[62vw] max-h-[820px] w-[62vw] max-w-[820px] rounded-full opacity-60 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(168,85,247,0.48) 0%, rgba(236,72,153,0.28) 45%, transparent 74%)',
        }}
      />
      <div
        className="aurora-orb-c absolute -left-[10%] top-[36%] h-[54vw] max-h-[720px] w-[54vw] max-w-[720px] rounded-full opacity-45 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(244,63,94,0.34) 0%, rgba(245,158,11,0.24) 48%, transparent 74%)',
        }}
      />
      <div
        className="aurora-orb-a absolute -right-[12%] top-[48%] h-[56vw] max-h-[740px] w-[56vw] max-w-[740px] rounded-full opacity-45 blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, rgba(16,185,129,0.38) 0%, rgba(6,182,212,0.22) 50%, transparent 74%)',
        }}
      />
      <div
        className="aurora-orb-b absolute bottom-[-16%] left-[22%] h-[52vw] max-h-[680px] w-[62vw] max-w-[920px] rounded-full opacity-50 blur-[125px]"
        style={{
          background:
            'radial-gradient(ellipse, rgba(99,102,241,0.42) 0%, rgba(217,70,239,0.25) 48%, transparent 74%)',
        }}
      />

      {/* Architectural studio dot-grid overlay fading smoothly toward edges */}
      <div
        className="absolute inset-0 opacity-[0.26]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(186,230,253,0.38) 1px, transparent 1px)',
          backgroundSize: '34px 34px',
          maskImage:
            'radial-gradient(ellipse 88% 82% at 50% 42%, #000 35%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 88% 82% at 50% 42%, #000 35%, transparent 100%)',
        }}
      />

      {/* Soft diagonal studio light beam */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background:
            'linear-gradient(118deg, transparent 18%, rgba(56,189,248,0.09) 38%, rgba(192,132,252,0.11) 50%, rgba(251,146,60,0.06) 64%, transparent 82%)',
        }}
      />

      {/* Subtle vignette to keep center content crisp and high contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, transparent 45%, rgba(5,7,18,0.52) 100%)',
        }}
      />
    </div>
  );
}
