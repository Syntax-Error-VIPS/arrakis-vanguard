import React from "react";

const ArrakisIdModal = ({ arrakisId, clanName, clanColor, onLogout }) => {
  if (!arrakisId) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
      <div className="bg-[#241812]/95 backdrop-blur-sm text-[#F5E6D3] pl-3 pr-1.5 py-1 rounded-full text-xs font-mono border border-[#9B683C]/60 shadow-lg flex items-center gap-2">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: clanColor || "#E07A2C" }}
        />
        <span className="font-bold text-[#FFE7A3]">{arrakisId}</span>
        {clanName && (
          <span className="hidden sm:inline text-[#B88252] text-[10px] border-l border-[#9B683C]/35 pl-2">
            {clanName}
          </span>
        )}
        <button
          type="button"
          onClick={onLogout}
          title="Sign out"
          className="ml-1 px-2 py-0.5 rounded-full bg-[#150E0A] hover:bg-[#E07A2C] text-[#DCC7B0] hover:text-white text-[10px] font-bold uppercase transition-colors cursor-pointer"
        >
          Log out
        </button>
      </div>
    </div>
  );
};

export default ArrakisIdModal;
