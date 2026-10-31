import React, { useMemo } from 'react';
import { BarcodeFormat } from '../types';
import { encodeBarcodeBits, detectBarcodeFormat } from '../utils/barcodeEngine';

interface BarcodeSvgProps {
  value: string;
  format?: BarcodeFormat;
  height?: number;
  moduleWidth?: number;
  showText?: boolean;
  className?: string;
  textClassName?: string;
  quietZoneModules?: number;
}

/**
 * Renders a crisp, high-contrast vector SVG barcode with proper quiet zones
 * for optical camera and laser POS barcode scanners.
 */
export const BarcodeSvg: React.FC<BarcodeSvgProps> = ({
  value,
  format,
  height = 48,
  moduleWidth = 1.6,
  showText = true,
  className = '',
  textClassName = '',
  quietZoneModules = 10,
}) => {
  const cleanValue = (value || '').trim();
  const resolvedFormat = format || detectBarcodeFormat(cleanValue);

  const { bars, totalModules } = useMemo(() => {
    const bits = encodeBarcodeBits(cleanValue, resolvedFormat);
    const rects: Array<{ x: number; w: number }> = [];
    let i = 0;
    while (i < bits.length) {
      if (bits[i] === '1') {
        let run = 1;
        while (i + run < bits.length && bits[i + run] === '1') {
          run++;
        }
        rects.push({ x: quietZoneModules + i, w: run });
        i += run;
      } else {
        i++;
      }
    }
    return {
      bars: rects,
      totalModules: bits.length + quietZoneModules * 2,
    };
  }, [cleanValue, resolvedFormat, quietZoneModules]);

  if (!cleanValue) {
    return (
      <div className="inline-flex items-center justify-center px-3 py-2 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-mono">
        No Barcode Assigned
      </div>
    );
  }

  const svgWidth = Math.max(120, Math.round(totalModules * moduleWidth));

  return (
    <div className={`inline-flex flex-col items-center bg-white px-2 py-1.5 rounded select-all ${className}`}>
      <svg
        viewBox={`0 0 ${totalModules} ${height}`}
        width={svgWidth}
        height={height}
        className="max-w-full h-auto block"
        shapeRendering="crispEdges"
        aria-label={`Barcode ${cleanValue}`}
      >
        <rect x="0" y="0" width={totalModules} height={height} fill="#FFFFFF" />
        {bars.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x}
            y={0}
            width={bar.w}
            height={height}
            fill="#000000"
          />
        ))}
      </svg>
      {showText && (
        <span
          className={`font-mono text-[11px] font-bold tracking-[0.16em] text-black mt-1 leading-none ${textClassName}`}
        >
          {cleanValue}
        </span>
      )}
    </div>
  );
};
