import React, { useEffect, useMemo, useState } from 'react';

export type CalcMode = 'units' | 'time' | 'bases' | 'dev-calc';

interface CalculatorsStudioProps {
  initialMode?: CalcMode;
}

const MODES: { id: CalcMode; label: string }[] = [
  { id: 'units', label: 'Unit Converter' },
  { id: 'time', label: 'World Clock & Epoch' },
  { id: 'bases', label: 'Number Base & Roman' },
  { id: 'dev-calc', label: 'Aspect Ratio / Chmod / Cron' },
];

const UNIT_GROUPS: Record<string, { name: string; factors: Record<string, number> }> = {
  length: {
    name: 'Length',
    factors: { Meter: 1, Kilometer: 1000, Centimeter: 0.01, Millimeter: 0.001, Mile: 1609.344, Foot: 0.3048, Inch: 0.0254 },
  },
  data: {
    name: 'Digital Storage',
    factors: { Byte: 1, Kilobyte: 1024, Megabyte: 1024 ** 2, Gigabyte: 1024 ** 3, Terabyte: 1024 ** 4 },
  },
  weight: {
    name: 'Weight',
    factors: { Kilogram: 1, Gram: 0.001, Pound: 0.45359237, Ounce: 0.0283495 },
  },
  speed: {
    name: 'Speed',
    factors: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 0.514444 },
  },
};

function toRoman(num: number): string {
  if (num < 1 || num > 3999) return 'Out of range (1–3999)';
  const table: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let n = Math.floor(num);
  let out = '';
  for (const [val, sym] of table) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out;
}

export const CalculatorsStudio: React.FC<CalculatorsStudioProps> = ({ initialMode = 'units' }) => {
  const [mode, setMode] = useState<CalcMode>(initialMode);

  // Units
  const [unitGroup, setUnitGroup] = useState<keyof typeof UNIT_GROUPS>('data');
  const [unitVal, setUnitVal] = useState(10);
  const [fromUnit, setFromUnit] = useState('Megabyte');
  const [toUnit, setToUnit] = useState('Kilobyte');

  // Time
  const [epochSec, setEpochSec] = useState(() => Math.floor(Date.now() / 1000));

  // Bases
  const [decNum, setDecNum] = useState(2026);

  // Aspect & Chmod & Cron
  const [ratioW, setRatioW] = useState(1920);
  const [ratioH, setRatioH] = useState(1080);
  const [chmodBits, setChmodBits] = useState({
    ur: true, uw: true, ux: true,
    gr: true, gw: false, gx: true,
    or: true, ow: false, ox: true,
  });
  const [cronMin, setCronMin] = useState('0');
  const [cronHour, setCronHour] = useState('*/6');
  const [cronDom, setCronDom] = useState('*');
  const [cronMonth, setCronMonth] = useState('*');
  const [cronDow, setCronDow] = useState('*');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const keys = Object.keys(UNIT_GROUPS[unitGroup].factors);
    setFromUnit(keys[0]);
    setToUnit(keys[1] || keys[0]);
  }, [unitGroup]);

  const convertedUnit = useMemo(() => {
    const factors = UNIT_GROUPS[unitGroup].factors;
    const base = unitVal * (factors[fromUnit] ?? 1);
    return base / (factors[toUnit] ?? 1);
  }, [unitGroup, unitVal, fromUnit, toUnit]);

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const aspectLabel = useMemo(() => {
    if (ratioW <= 0 || ratioH <= 0) return '1:1';
    const d = gcd(ratioW, ratioH);
    return `${ratioW / d}:${ratioH / d}`;
  }, [ratioW, ratioH]);

  const chmodOctal = useMemo(() => {
    const u = (chmodBits.ur ? 4 : 0) + (chmodBits.uw ? 2 : 0) + (chmodBits.ux ? 1 : 0);
    const g = (chmodBits.gr ? 4 : 0) + (chmodBits.gw ? 2 : 0) + (chmodBits.gx ? 1 : 0);
    const o = (chmodBits.or ? 4 : 0) + (chmodBits.ow ? 2 : 0) + (chmodBits.ox ? 1 : 0);
    return `${u}${g}${o}`;
  }, [chmodBits]);

  const worldTimes = useMemo(() => {
    const d = new Date(epochSec * 1000);
    const zones = ['UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo', 'Asia/Seoul'];
    return zones.map((tz) => ({
      tz,
      formatted: new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        dateStyle: 'medium',
        timeStyle: 'medium',
      }).format(d),
    }));
  }, [epochSec]);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto w-fit max-w-full">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              mode === m.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {mode === 'units' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {Object.entries(UNIT_GROUPS).map(([key, g]) => (
              <button
                key={key}
                type="button"
                onClick={() => setUnitGroup(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                  unitGroup === key ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <label className="space-y-1 block">
              <span className="text-xs font-medium">Value</span>
              <input type="number" value={unitVal} onChange={(e) => setUnitVal(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-sm" />
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium">From</span>
              <select value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
                {Object.keys(UNIT_GROUPS[unitGroup].factors).map((u) => <option key={u}>{u}</option>)}
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="text-xs font-medium">To</span>
              <select value={toUnit} onChange={(e) => setToUnit(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
                {Object.keys(UNIT_GROUPS[unitGroup].factors).map((u) => <option key={u}>{u}</option>)}
              </select>
            </label>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-base tabular-nums">
            {unitVal} {fromUnit} = <span className="font-semibold text-indigo-600 dark:text-indigo-400">{Number(convertedUnit.toFixed(6))} {toUnit}</span>
          </div>
        </div>
      )}

      {mode === 'time' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 block">
              <span className="text-xs font-medium">Unix Timestamp (seconds)</span>
              <input type="number" value={epochSec} onChange={(e) => setEpochSec(Number(e.target.value))} className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-sm" />
            </label>
            <button type="button" onClick={() => setEpochSec(Math.floor(Date.now() / 1000))} className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-medium cursor-pointer">
              Set Now
            </button>
          </div>
          <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
            ISO-8601: {new Date(epochSec * 1000).toISOString()}
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
            {worldTimes.map((w) => (
              <div key={w.tz} className="flex justify-between px-4 py-2.5 text-xs">
                <span className="font-medium">{w.tz}</span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">{w.formatted}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'bases' && (
        <div className="space-y-4">
          <label className="space-y-1 block max-w-xs">
            <span className="text-xs font-medium">Decimal Integer</span>
            <input type="number" value={decNum} onChange={(e) => setDecNum(Math.max(0, Math.floor(Number(e.target.value))))} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-mono text-sm" />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-mono text-xs tabular-nums">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 mb-1">Binary (Base 2)</div>
              <div className="font-semibold break-all">{decNum.toString(2)}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 mb-1">Octal (Base 8)</div>
              <div className="font-semibold">{decNum.toString(8)}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 mb-1">Hexadecimal (Base 16)</div>
              <div className="font-semibold uppercase">0x{decNum.toString(16)}</div>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-slate-500 mb-1">Roman Numeral</div>
              <div className="font-semibold">{toRoman(decNum)}</div>
            </div>
          </div>
        </div>
      )}

      {mode === 'dev-calc' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold">Aspect Ratio</div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={ratioW} onChange={(e) => setRatioW(Number(e.target.value))} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-xs" />
              <input type="number" value={ratioH} onChange={(e) => setRatioH(Number(e.target.value))} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-xs" />
            </div>
            <div className="font-mono text-sm font-semibold text-indigo-600 dark:text-indigo-400">
              Ratio: {aspectLabel}
            </div>
          </div>

          <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold">Unix Chmod ({chmodOctal})</div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(['u', 'g', 'o'] as const).map((scope) => (
                <div key={scope} className="space-y-1">
                  <div className="font-mono text-slate-500 uppercase">{scope === 'u' ? 'Owner' : scope === 'g' ? 'Group' : 'Public'}</div>
                  {(['r', 'w', 'x'] as const).map((perm) => {
                    const k = `${scope}${perm}` as keyof typeof chmodBits;
                    return (
                      <label key={k} className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={chmodBits[k]}
                          onChange={(e) => setChmodBits((prev) => ({ ...prev, [k]: e.target.checked }))}
                        />
                        <span className="font-mono">{perm.toUpperCase()}</span>
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="font-mono text-xs text-indigo-600 dark:text-indigo-400">chmod {chmodOctal} file</div>
          </div>

          <div className="space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold">Cron Expression</div>
            <div className="grid grid-cols-5 gap-1.5 font-mono text-xs">
              <input value={cronMin} onChange={(e) => setCronMin(e.target.value)} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-center" />
              <input value={cronHour} onChange={(e) => setCronHour(e.target.value)} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-center" />
              <input value={cronDom} onChange={(e) => setCronDom(e.target.value)} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-center" />
              <input value={cronMonth} onChange={(e) => setCronMonth(e.target.value)} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-center" />
              <input value={cronDow} onChange={(e) => setCronDow(e.target.value)} className="px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-center" />
            </div>
            <div className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
              {cronMin} {cronHour} {cronDom} {cronMonth} {cronDow}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
