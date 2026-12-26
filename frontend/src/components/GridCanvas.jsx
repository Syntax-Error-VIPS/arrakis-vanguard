import React, { useRef, useEffect, useState } from "react";

const GridCanvas = ({ gridData, routeData, mode = 'risk' }) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [size, setSize] = useState(600);

  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const width = containerRef.current.clientWidth;
        setSize(width);
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !gridData) return;

    const ctx = canvas.getContext("2d");
    const { grid_size, cells } = gridData;
    const cellSize = size / grid_size;

    // Clear canvas
    ctx.clearRect(0, 0, size, size);

    // Draw Heatmap Cells
    cells.forEach((cell) => {
      const x = cell.x * cellSize;
      const y = cell.y * cellSize;

      let color;
      if (mode === 'risk') {
        // Red gradient for worm risk
        const alpha = 0.1 + (cell.worm_risk * 0.8);
        color = `rgba(220, 38, 38, ${alpha})`;
      } else {
        // Gold/Amber gradient for spice density
        const alpha = 0.1 + (cell.spice_density * 0.8);
        color = `rgba(217, 119, 6, ${alpha})`;
      }

      ctx.fillStyle = color;
      ctx.fillRect(x, y, cellSize, cellSize);

      // Grid lines
      ctx.strokeStyle = "rgba(0, 0, 0, 0.05)";
      ctx.strokeRect(x, y, cellSize, cellSize);
    });

    // Draw Route Overlay
    if (routeData && routeData.path) {
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#2563eb"; // Blue for route
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      routeData.path.forEach((point, index) => {
        const x = (point[0] + 0.5) * cellSize;
        const y = (point[1] + 0.5) * cellSize;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Start and End markers
      const start = routeData.path[0];
      const end = routeData.path[routeData.path.length - 1];

      // Start point (Green)
      ctx.fillStyle = "#16a34a";
      ctx.beginPath();
      ctx.arc((start[0] + 0.5) * cellSize, (start[1] + 0.5) * cellSize, cellSize/4, 0, Math.PI * 2);
      ctx.fill();

      // End point (Goal/Extraction - Red marker)
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.arc((end[0] + 0.5) * cellSize, (end[1] + 0.5) * cellSize, cellSize/4, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [gridData, routeData, mode, size]);

  return (
    <div ref={containerRef} className="relative w-full aspect-square bg-slate-900 rounded-xl overflow-hidden shadow-inner border-4 border-slate-800">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        className="block"
      />

      {/* Simulation Disclaimer Badge */}
      <div className="absolute bottom-4 left-4 bg-black/70 backdrop-blur-md px-3 py-1 rounded-full border border-white/20 pointer-events-none">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
          </span>
          <span className="text-[10px] font-bold text-white uppercase tracking-widest">Simulated Telemetry</span>
        </div>
      </div>

      {/* Legend */}
      <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-md p-3 rounded-lg border border-gray-200 shadow-lg text-[10px] font-bold text-gray-700 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-red-600 rounded"></div>
          <span>WORM RISK</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-amber-500 rounded"></div>
          <span>SPICE DENSITY</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-0.5 bg-blue-600"></div>
          <span>A* ROUTE</span>
        </div>
      </div>
    </div>
  );
};

export default GridCanvas;
