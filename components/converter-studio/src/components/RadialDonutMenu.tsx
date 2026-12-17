import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { TargetFormat, formatBytes } from '../lib/converter/types';

interface RadialDonutMenuProps {
  targets: TargetFormat[];
  sourceName: string;
  sourceExt: string;
  sourceSize?: number;
  activeSliceIndex: number | null;
  status?: 'idle' | 'converting' | 'done' | 'error';
  progress?: number;
  onHoverSlice: (index: number | null) => void;
  onSelectTarget: (targetExt: string) => void;
  size?: number;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function createDonutSlicePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
): string {
  const p1 = polarToCartesian(cx, cy, outerR, endAngle);
  const p2 = polarToCartesian(cx, cy, outerR, startAngle);
  const p3 = polarToCartesian(cx, cy, innerR, startAngle);
  const p4 = polarToCartesian(cx, cy, innerR, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 0 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 1 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export function getSliceIndexFromPointer(
  dx: number,
  dy: number,
  count: number,
  innerR = 52,
  outerR = 152
): number | null {
  if (count === 0) return null;
  const dist = Math.hypot(dx, dy);
  if (dist < innerR || dist > outerR) return null;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (angle < 0) angle += 360;
  const step = 360 / count;
  const idx = Math.floor(angle / step) % count;
  return idx;
}

export const RadialDonutMenu: React.FC<RadialDonutMenuProps> = ({
  targets,
  sourceName,
  sourceExt,
  sourceSize,
  activeSliceIndex,
  status = 'idle',
  progress = 0,
  onHoverSlice,
  onSelectTarget,
  size = 304,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.465;
  const innerR = size * 0.19;
  const visibleTargets = targets.slice(0, 10);
  const count = visibleTargets.length;
  const step = count > 0 ? 360 / count : 360;
  const gapDeg = count > 1 ? 2.6 : 0;

  const hoveredTarget = activeSliceIndex !== null ? visibleTargets[activeSliceIndex] : null;
  const ringCircumference = 2 * Math.PI * (innerR - 6);
  const ringOffset = ringCircumference - (Math.min(100, progress) / 100) * ringCircumference;

  return (
    <div
      className="relative select-none"
      style={{ width: size, height: size }}
      onMouseLeave={() => onHoverSlice(null)}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="overflow-visible drop-shadow-[0_14px_34px_rgba(15,23,42,0.16)] dark:drop-shadow-[0_16px_36px_rgba(0,0,0,0.55)]"
        role="menu"
        aria-label={`Convert ${sourceName}`}
      >
        {visibleTargets.map((target, idx) => {
          const startAngle = idx * step + gapDeg / 2;
          const endAngle = (idx + 1) * step - gapDeg / 2;
          const midAngle = (startAngle + endAngle) / 2;
          const labelPos = polarToCartesian(cx, cy, (innerR + outerR) / 2, midAngle);
          const isActive = activeSliceIndex === idx;
          const path = createDonutSlicePath(
            cx,
            cy,
            innerR,
            isActive ? outerR + 6 : outerR,
            startAngle,
            endAngle
          );

          return (
            <g
              key={target.ext}
              className="cursor-pointer transition-transform duration-150"
              onMouseEnter={() => onHoverSlice(idx)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectTarget(target.ext);
              }}
              role="menuitem"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTarget(target.ext);
                }
              }}
            >
              <path
                d={path}
                className={
                  isActive
                    ? 'fill-indigo-600 stroke-indigo-500 dark:fill-indigo-500 dark:stroke-indigo-400 transition-colors duration-150'
                    : 'fill-white stroke-slate-200 hover:fill-slate-50 dark:fill-slate-900 dark:stroke-slate-700 dark:hover:fill-slate-800 transition-colors duration-150'
                }
                strokeWidth={1.25}
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="central"
                className={`font-mono text-[12px] font-semibold tracking-tight pointer-events-none ${
                  isActive ? 'fill-white' : 'fill-slate-800 dark:fill-slate-100'
                }`}
              >
                {target.label}
              </text>
            </g>
          );
        })}

        {/* Center hub */}
        <circle
          cx={cx}
          cy={cy}
          r={innerR - 3}
          className="fill-slate-900 dark:fill-slate-950 stroke-slate-200 dark:stroke-slate-700"
          strokeWidth={1.5}
        />

        {/* Progress ring inside hub */}
        {(status === 'converting' || status === 'done') && (
          <circle
            cx={cx}
            cy={cy}
            r={innerR - 6}
            fill="none"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={status === 'done' ? 0 : ringOffset}
            transform={`rotate(-90 ${cx} ${cy})`}
            className={status === 'done' ? 'stroke-emerald-400 transition-all duration-200' : 'stroke-indigo-400 transition-all duration-150'}
          />
        )}
      </svg>

      {/* Hub label overlay */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div className="flex flex-col items-center justify-center text-center px-3" style={{ width: innerR * 1.8 }}>
          {status === 'converting' ? (
            <>
              <Loader2 className="w-4 h-4 text-indigo-300 animate-spin mb-0.5" />
              <span className="font-mono text-[11px] font-semibold text-white tabular-nums">
                {Math.round(progress)}%
              </span>
            </>
          ) : status === 'done' ? (
            <>
              <Check className="w-4 h-4 text-emerald-400 mb-0.5" />
              <span className="font-mono text-[10px] font-semibold text-emerald-300">Saved</span>
            </>
          ) : hoveredTarget ? (
            <>
              <span className="font-mono text-[10px] text-slate-400">
                .{sourceExt.toUpperCase() || 'FILE'}
              </span>
              <span className="font-mono text-[13px] font-semibold text-indigo-300">
                → {hoveredTarget.label}
              </span>
            </>
          ) : (
            <>
              <span className="font-mono text-[12px] font-semibold text-white uppercase truncate max-w-full">
                .{sourceExt || 'FILE'}
              </span>
              {sourceSize !== undefined && (
                <span className="font-mono text-[10px] text-slate-400 tabular-nums mt-0.5">
                  {formatBytes(sourceSize)}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
