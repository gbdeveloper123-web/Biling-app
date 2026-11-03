import React, { useState, useEffect, useRef } from 'react';
import { Plus, GripVertical } from 'lucide-react';
import { playClickSound } from '../utils/motion';

interface DraggableQuickAddButtonProps {
  onClick: () => void;
}

const STORAGE_KEY = 'vyaparise_fab_coords';
const BUTTON_SIZE = 56; // 56px round button

export const DraggableQuickAddButton: React.FC<DraggableQuickAddButtonProps> = ({ onClick }) => {
  const [coords, setCoords] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [hasMoved, setHasMoved] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const dragStartRef = useRef<{ startX: number; startY: number; initX: number; initY: number } | null>(null);
  const buttonRef = useRef<HTMLDivElement>(null);

  // Initialize position (default bottom-right, or loaded from localStorage)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const clampCoords = (x: number, y: number) => {
      const padding = 16;
      const bottomPad = window.innerWidth < 1024 ? 80 : 16;
      const maxX = Math.max(padding, window.innerWidth - BUTTON_SIZE - padding);
      const maxY = Math.max(padding, window.innerHeight - BUTTON_SIZE - bottomPad);
      return {
        x: Math.min(Math.max(padding, x), maxX),
        y: Math.min(Math.max(padding, y), maxY),
      };
    };

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          setCoords(clampCoords(parsed.x, parsed.y));
          return;
        }
      }
    } catch {
      // ignore JSON parse error
    }

    // Default: Bottom-right corner (above mobile bottom nav on small screens)
    const defaultX = window.innerWidth - BUTTON_SIZE - 24;
    const defaultY = window.innerHeight - BUTTON_SIZE - (window.innerWidth < 1024 ? 86 : 36);
    setCoords(clampCoords(defaultX, defaultY));

    // Re-clamp on window resize
    const handleResize = () => {
      setCoords((prev) => {
        if (!prev) return null;
        return clampCoords(prev.x, prev.y);
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Pointer drag listeners
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only primary button
    if (e.button !== 0) return;
    if (!coords) return;

    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initX: coords.x,
      initY: coords.y,
    };
    setIsDragging(true);
    setHasMoved(false);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current) return;

    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;

    // Movement threshold to differentiate click from drag
    if (Math.hypot(dx, dy) > 4) {
      setHasMoved(true);
    }

    const nextX = dragStartRef.current.initX + dx;
    const nextY = dragStartRef.current.initY + dy;

    const padding = 12;
    const bottomPad = window.innerWidth < 1024 ? 76 : 12;
    const maxX = Math.max(padding, window.innerWidth - BUTTON_SIZE - padding);
    const maxY = Math.max(padding, window.innerHeight - BUTTON_SIZE - bottomPad);

    const clamped = {
      x: Math.min(Math.max(padding, nextX), maxX),
      y: Math.min(Math.max(padding, nextY), maxY),
    };

    setCoords(clamped);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);

    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {
      // ignore
    }

    if (!hasMoved) {
      // It was a click!
      playClickSound();
      onClick();
    } else if (coords) {
      // Persist new position
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(coords));
      } catch {
        // ignore
      }
    }

    dragStartRef.current = null;
  };

  if (!coords) return null;

  return (
    <div
      ref={buttonRef}
      style={{
        transform: `translate3d(${coords.x}px, ${coords.y}px, 0)`,
        position: 'fixed',
        left: 0,
        top: 0,
      }}
      className="z-50 select-none touch-none print:hidden"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div className="relative group">
        {/* Floating Tooltip */}
        {showTooltip && !isDragging && (
          <div className="absolute bottom-full right-0 mb-2.5 px-3 py-1.5 bg-slate-900/95 text-white text-[11px] font-bold rounded-xl shadow-xl backdrop-blur-xs whitespace-nowrap pointer-events-none animate-in fade-in zoom-in-95 duration-150 border border-cyan-400/30">
            <div className="flex items-center gap-1.5">
              <span>Quick &amp; Add Actions</span>
              <span className="text-[10px] text-cyan-300 font-normal">• Drag anywhere</span>
            </div>
          </div>
        )}

        {/* Rotating Orbital Ring ("जो घूमता रहता है") */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 rounded-full border-2 border-dashed border-[#00CEC9]/70 animate-spin"
          style={{ animationDuration: '9s' }}
        />

        {/* Circular Draggable Button */}
        <button
          type="button"
          aria-label="Quick Actions Floating Button"
          className={`relative w-14 h-14 rounded-full bg-linear-to-tr from-[#0984E3] to-[#00CEC9] hover:from-[#0877CD] hover:to-[#00B5B0] text-white flex items-center justify-center shadow-xl shadow-blue-500/30 border-2 border-white dark:border-slate-800 transition-all duration-150 ${
            isDragging
              ? 'cursor-grabbing scale-105 shadow-2xl ring-4 ring-blue-400/40'
              : 'cursor-grab hover:scale-105 active:scale-95'
          }`}
        >
          {/* Subtle drag dots indicator on hover */}
          <div className="absolute -top-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-60 transition-opacity pointer-events-none">
            <div className="flex gap-0.5">
              <span className="w-1 h-1 rounded-full bg-white" />
              <span className="w-1 h-1 rounded-full bg-white" />
              <span className="w-1 h-1 rounded-full bg-white" />
            </div>
          </div>

          <Plus
            className={`w-7 h-7 text-white transition-transform duration-300 ${
              isDragging ? 'rotate-45' : 'group-hover:rotate-90'
            }`}
          />
        </button>
      </div>
    </div>
  );
};
