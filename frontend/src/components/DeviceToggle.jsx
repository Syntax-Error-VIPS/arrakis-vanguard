import React from "react";

/**
 * Fixed top-right Desktop / Mobile view switcher.
 * - "desktop": renders the app normally.
 * - "mobile":  renders the app inside a phone-frame preview (see DeviceFrame),
 *   so the mobile layout can be demoed on a desktop screen.
 *
 * Hidden when the page itself is running inside the phone-frame preview
 * (`?device-preview=1`) to avoid a toggle nested inside the frame.
 */
const DeviceToggle = ({ view, onChange }) => {
  const isPreview =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).has("device-preview");

  if (isPreview) return null;

  const BTN_BASE =
    "px-3 py-1.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider transition-all cursor-pointer border";

  return (
    <div
      role="group"
      aria-label="Preview device"
      className="fixed top-4 right-4 z-[110] flex items-center gap-1 bg-[#241812]/95 backdrop-blur rounded-full border border-[#9B683C]/50 shadow-[0_8px_24px_rgba(0,0,0,0.55)] p-1"
    >
      <button
        type="button"
        aria-pressed={view === "desktop"}
        onClick={() => onChange("desktop")}
        className={`${BTN_BASE} ${
          view === "desktop"
            ? "bg-[#E07A2C] border-[#FFE7A3] text-white shadow"
            : "text-[#B88252] border-[#9B683C]/30 hover:border-[#E07A2C] hover:text-[#F6C453]"
        }`}
      >
        🖥 Desktop
      </button>
      <button
        type="button"
        aria-pressed={view === "mobile"}
        onClick={() => onChange("mobile")}
        className={`${BTN_BASE} ${
          view === "mobile"
            ? "bg-[#E07A2C] border-[#FFE7A3] text-white shadow"
            : "text-[#B88252] border-[#9B683C]/30 hover:border-[#E07A2C] hover:text-[#F6C453]"
        }`}
      >
        📱 Mobile
      </button>
    </div>
  );
};

export default DeviceToggle;
