import React, { useMemo } from "react";

const PHONE_W = 390;
const PHONE_H = 844;

/**
 * iPhone-style frame that renders the current app inside an iframe sized to a
 * real phone viewport (390px). Because the iframe has its own viewport, every
 * `sm:` / `lg:` Tailwind breakpoint inside it resolves exactly as it would on
 * a real mobile device. `localStorage` is shared (same origin), so the
 * Arrakis ID is preserved.
 */
const DeviceFrame = () => {
  const src = useMemo(() => {
    const u = new URL(window.location.href);
    u.searchParams.set("device-preview", "1");
    return u.toString();
  }, []);

  const phoneH = Math.min(PHONE_H, Math.max(480, (window.innerHeight || 800) - 96));

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#0C0908]">
      {/* subtle dune backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          background:
            "radial-gradient(circle at 25% 75%, rgba(224,122,44,0.16) 0%, transparent 45%), radial-gradient(circle at 80% 20%, rgba(184,130,82,0.12) 0%, transparent 45%)",
        }}
      />

      <div className="relative z-10 flex flex-col items-center gap-3">
        {/* Phone shell */}
        <div
          className="relative rounded-[2.8rem] border-[10px] border-[#2B1D14] bg-black overflow-hidden shadow-[0_36px_90px_rgba(0,0,0,0.85),0_0_0_1px_rgba(184,130,82,0.25)]"
          style={{ width: PHONE_W + 20, height: phoneH + 20 }}
        >
          {/* Dynamic island */}
          <div
            aria-hidden="true"
            className="absolute top-1.5 left-1/2 -translate-x-1/2 z-30 w-28 h-4 rounded-full bg-black border border-[#2B1D14]/80 shadow-inner"
          />
          <iframe
            src={src}
            title="Arrakis Vanguard — mobile preview"
            className="w-full h-full border-0 bg-[#120E0B]"
          />
        </div>
        <span className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#B88252]/80">
          Mobile preview · 390 px viewport · same Arrakis ID
        </span>
      </div>
    </div>
  );
};

export default DeviceFrame;
