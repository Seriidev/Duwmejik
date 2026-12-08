'use client'

import { useMemo, useState } from 'react'
import { cn } from '@/lib/cn'

const BLEED_MM = 4
const GAP_MAX = 5

type Shape = 'rect' | 'circle'
type SheetPreset = 'A3+' | 'A3' | 'A4' | 'A5' | 'A6' | 'custom'

const SHEET_PRESETS: { id: SheetPreset; label: string; w?: number; h?: number }[] = [
  { id: 'A3+', label: 'A3+', w: 320, h: 450 },
  { id: 'A3', label: 'A3', w: 297, h: 420 },
  { id: 'A4', label: 'A4', w: 210, h: 297 },
  { id: 'A5', label: 'A5', w: 148, h: 210 },
  { id: 'A6', label: 'A6', w: 105, h: 148 },
  { id: 'custom', label: 'Произвольный' },
]

function readMm(value: string) {
  const n = Number(value.replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
}

function readGap(value: string) {
  const n = Number(value.replace(',', '.'))
  if (!Number.isFinite(n) || n < 0) return null
  return Math.min(n, GAP_MAX)
}

/** Сколько штук размера `size` влезет в `span` с зазором `gap` между ними. */
function packAlong(span: number, size: number, gap: number) {
  if (size > span) return 0
  return Math.floor((span + gap) / (size + gap))
}

function fitCount(sheetW: number, sheetH: number, itemW: number, itemH: number, gap: number) {
  const cols = packAlong(sheetW, itemW, gap)
  const rows = packAlong(sheetH, itemH, gap)
  return { cols, rows, total: Math.max(0, cols) * Math.max(0, rows) }
}

function blockSize(count: number, size: number, gap: number) {
  if (count <= 0) return 0
  return count * size + (count - 1) * gap
}

export function SheetFitPanel() {
  const [sheetPreset, setSheetPreset] = useState<SheetPreset>('A4')
  const [sheetW, setSheetW] = useState('210')
  const [sheetH, setSheetH] = useState('297')
  const [shape, setShape] = useState<Shape>('rect')
  const [itemW, setItemW] = useState('90')
  const [itemH, setItemH] = useState('50')
  const [diameter, setDiameter] = useState('60')
  const [gap, setGap] = useState('2')
  const [rotate, setRotate] = useState(false)

  function pickSheet(id: SheetPreset) {
    setSheetPreset(id)
    const preset = SHEET_PRESETS.find((item) => item.id === id)
    if (preset?.w && preset?.h) {
      setSheetW(String(preset.w))
      setSheetH(String(preset.h))
    }
  }

  function editSheetW(value: string) {
    setSheetW(value)
    if (sheetPreset !== 'custom') setSheetPreset('custom')
  }

  function editSheetH(value: string) {
    setSheetH(value)
    if (sheetPreset !== 'custom') setSheetPreset('custom')
  }

  const todayTitle = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()).replace(' г.', '')

  const calc = useMemo(() => {
    const sw = readMm(sheetW)
    const sh = readMm(sheetH)
    const g = readGap(gap)
    if (sw === null || sh === null || g === null) return null

    let rawW: number
    let rawH: number
    if (shape === 'circle') {
      const d = readMm(diameter)
      if (d === null) return null
      rawW = d
      rawH = d
    } else {
      const iw = readMm(itemW)
      const ih = readMm(itemH)
      if (iw === null || ih === null) return null
      rawW = iw
      rawH = ih
    }

    const usedW = rawW + BLEED_MM
    const usedH = rawH + BLEED_MM
    const placeW = shape === 'circle' || !rotate ? usedW : usedH
    const placeH = shape === 'circle' || !rotate ? usedH : usedW

    const normal = fitCount(sw, sh, usedW, usedH, g)
    const flipped = shape === 'circle' ? normal : fitCount(sw, sh, usedH, usedW, g)
    const best = flipped.total > normal.total ? flipped : normal
    const active = shape === 'circle' || !rotate ? normal : flipped

    const blockW = blockSize(active.cols, placeW, g)
    const blockH = blockSize(active.rows, placeH, g)
    const offsetX = (sw - blockW) / 2
    const offsetY = (sh - blockH) / 2

    return {
      sw,
      sh,
      shape,
      gap: g,
      rawW,
      rawH,
      usedW,
      usedH,
      placeW,
      placeH,
      normal,
      flipped,
      best,
      active,
      blockW,
      blockH,
      offsetX,
      offsetY,
      leftoverW: sw - blockW,
      leftoverH: sh - blockH,
    }
  }, [sheetW, sheetH, shape, itemW, itemH, diameter, gap, rotate])

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-4xl font-semibold tracking-tight">Раскладка</h1>
        <p className="pb-1 text-sm text-neutral-400">{todayTitle}</p>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-neutral-500">
        Укажите размер листа с рулона и размер изделия. К изделию добавляется {BLEED_MM}&nbsp;мм по ширине и высоте, между объектами — зазор до {GAP_MAX}&nbsp;мм. Раскладка всегда по центру листа.
      </p>

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="grid gap-4">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <h2 className="text-base font-semibold">Лист (рулон)</h2>
            <p className="mt-1 text-sm text-neutral-500">Готовый формат или свой размер в миллиметрах</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {SHEET_PRESETS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => pickSheet(item.id)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-sm font-medium',
                    sheetPreset === item.id ? 'bg-[#5b4dff] text-white' : 'bg-[#f6f7f9] text-neutral-600 hover:bg-neutral-200/70',
                  )}
                >
                  {item.label}
                  {item.w && item.h ? <span className="ml-1.5 text-[11px] font-normal opacity-70">{item.w}×{item.h}</span> : null}
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <MmField label="Ширина листа" value={sheetW} onChange={editSheetW} />
              <MmField label="Высота листа" value={sheetH} onChange={editSheetH} />
            </div>
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <h2 className="text-base font-semibold">Изделие</h2>
            <div className="mt-3 inline-flex rounded-xl bg-[#f6f7f9] p-1">
              <ShapeTab active={shape === 'rect'} onClick={() => setShape('rect')} label="Прямоугольник" />
              <ShapeTab active={shape === 'circle'} onClick={() => setShape('circle')} label="Круг" />
            </div>

            {shape === 'rect' ? (
              <>
                <p className="mt-4 text-sm text-neutral-500">Чистый размер. +{BLEED_MM}&nbsp;мм добавятся автоматически</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <MmField label="Ширина изделия" value={itemW} onChange={setItemW} />
                  <MmField label="Высота изделия" value={itemH} onChange={setItemH} />
                </div>
              </>
            ) : (
              <>
                <p className="mt-4 text-sm text-neutral-500">Диаметр круга. +{BLEED_MM}&nbsp;мм к диаметру добавятся автоматически</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <MmField label="Диаметр" value={diameter} onChange={setDiameter} />
                </div>
              </>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <GapField value={gap} onChange={setGap} />
            </div>

            {calc && (
              <p className="mt-3 rounded-xl bg-[#f6f7f9] px-3 py-2.5 text-sm text-neutral-600">
                С запасом:{' '}
                <span className="font-semibold text-neutral-900">
                  {calc.shape === 'circle'
                    ? `Ø ${fmt(calc.usedW)} мм`
                    : `${fmt(calc.usedW)} × ${fmt(calc.usedH)} мм`}
                </span>
                {calc.gap > 0 ? ` · зазор ${fmt(calc.gap)} мм` : ' · без зазора'}
              </p>
            )}

            {shape === 'rect' && (
              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  checked={rotate}
                  onChange={(event) => setRotate(event.target.checked)}
                  className="size-4 rounded border-neutral-300 accent-[#5b4dff]"
                />
                Повернуть изделие на 90°
              </label>
            )}
          </section>

          {calc && (
            <section className="rounded-2xl border border-neutral-200 bg-white p-5">
              <h2 className="text-base font-semibold">Вместимость</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Stat label="На лист" value={String(calc.active.total)} unit="шт." accent />
                <Stat label="По ширине" value={String(calc.active.cols)} unit="ряд" />
                <Stat label="По высоте" value={String(calc.active.rows)} unit="ряд" />
              </div>
              <div className="mt-4 grid gap-2 text-sm text-neutral-500">
                <p>
                  По центру листа · поля {fmt(calc.offsetX)} мм слева/справа · {fmt(calc.offsetY)} мм сверху/снизу
                </p>
                {shape === 'rect' && calc.flipped.total !== calc.normal.total && (
                  <p>
                    Без поворота: {calc.normal.total} шт. · С поворотом: {calc.flipped.total} шт.
                    {calc.best.total === calc.active.total ? (
                      <span className="text-emerald-600"> — сейчас лучший вариант</span>
                    ) : (
                      <span className="text-amber-600"> — можно вместить больше, переключив поворот</span>
                    )}
                  </p>
                )}
              </div>
            </section>
          )}
        </div>

        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h2 className="text-base font-semibold">Превью раскладки</h2>
          <p className="mt-1 text-sm text-neutral-500">Изделия по центру листа</p>
          {calc && calc.active.total > 0 ? (
            <SheetPreview
              sheetW={calc.sw}
              sheetH={calc.sh}
              itemW={calc.placeW}
              itemH={calc.placeH}
              cols={calc.active.cols}
              rows={calc.active.rows}
              gap={calc.gap}
              offsetX={calc.offsetX}
              offsetY={calc.offsetY}
              round={calc.shape === 'circle'}
            />
          ) : (
            <div className="mt-6 grid h-72 place-items-center rounded-xl border border-dashed border-neutral-200 bg-[#fafafa] text-sm text-neutral-400">
              {calc ? 'Изделие с запасом не помещается на лист' : 'Введите размеры больше нуля'}
            </div>
          )}
          {calc && calc.active.total > 0 && (
            <p className="mt-3 text-center text-xs text-neutral-400">
              Сетка {calc.active.cols} × {calc.active.rows}
              {calc.shape === 'circle' ? ` · Ø ${fmt(calc.placeW)} мм` : ` · ячейка ${fmt(calc.placeW)} × ${fmt(calc.placeH)} мм`}
              {calc.gap > 0 ? ` · зазор ${fmt(calc.gap)} мм` : ''}
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

function ShapeTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('rounded-lg px-3 py-1.5 text-sm font-medium', active ? 'bg-white text-neutral-900 shadow-sm' : 'text-neutral-500 hover:text-neutral-700')}
    >
      {label}
    </button>
  )
}

function MmField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium text-neutral-800">{label}</span>
      <span className="relative">
        <input
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^\d.,]/g, ''))}
          className="h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 pr-10 text-sm outline-none focus:ring-2 focus:ring-[#5b4dff]/25"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-neutral-400">мм</span>
      </span>
    </label>
  )
}

function GapField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const n = Number(value.replace(',', '.'))
  const clamped = Number.isFinite(n) ? Math.min(Math.max(n, 0), GAP_MAX) : 0

  return (
    <label className="grid gap-1.5 text-sm sm:col-span-2">
      <span className="flex items-center justify-between font-medium text-neutral-800">
        <span>Зазор между объектами</span>
        <span className="text-neutral-500">{fmt(clamped)} мм</span>
      </span>
      <input
        type="range"
        min={0}
        max={GAP_MAX}
        step={0.5}
        value={clamped}
        onChange={(event) => onChange(event.target.value)}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-neutral-200 accent-[#5b4dff]"
      />
      <span className="flex justify-between text-xs text-neutral-400">
        <span>0 мм</span>
        <span>до {GAP_MAX} мм</span>
      </span>
    </label>
  )
}

function Stat({ label, value, unit, accent = false }: { label: string; value: string; unit: string; accent?: boolean }) {
  return (
    <div className={cn('rounded-xl px-4 py-3', accent ? 'bg-[#efeaff]' : 'bg-[#f6f7f9]')}>
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={cn('mt-1 text-2xl font-semibold tracking-tight', accent ? 'text-[#5b4dff]' : 'text-neutral-900')}>
        {value}
        <span className="ml-1 text-sm font-medium text-neutral-400">{unit}</span>
      </p>
    </div>
  )
}

function SheetPreview({
  sheetW,
  sheetH,
  itemW,
  itemH,
  cols,
  rows,
  gap,
  offsetX,
  offsetY,
  round,
}: {
  sheetW: number
  sheetH: number
  itemW: number
  itemH: number
  cols: number
  rows: number
  gap: number
  offsetX: number
  offsetY: number
  round: boolean
}) {
  const maxCells = 400
  const total = cols * rows
  const show = total <= maxCells
  const ratio = sheetW / sheetH
  const stepX = itemW + gap
  const stepY = itemH + gap

  return (
    <div className="mt-6 flex justify-center">
      <div
        className="relative w-full max-w-md overflow-hidden rounded-xl border border-neutral-300 bg-[#f0f1f3] shadow-inner"
        style={{ aspectRatio: String(ratio) }}
      >
        {show ? (
          Array.from({ length: total }, (_, index) => {
            const col = index % cols
            const row = Math.floor(index / cols)
            const left = ((offsetX + col * stepX) / sheetW) * 100
            const top = ((offsetY + row * stepY) / sheetH) * 100
            const width = (itemW / sheetW) * 100
            const height = (itemH / sheetH) * 100
            return (
              <div
                key={index}
                className={cn('absolute border border-[#5b4dff]/40 bg-[#5b4dff]/15', round ? 'rounded-full' : 'rounded-[2px]')}
                style={{
                  left: `${left}%`,
                  top: `${top}%`,
                  width: `${width}%`,
                  height: `${height}%`,
                }}
              />
            )
          })
        ) : (
          <div
            className={cn('absolute bg-[repeating-linear-gradient(45deg,#5b4dff22_0_8px,#5b4dff11_8px_16px)]', round ? 'rounded-full' : 'rounded-sm')}
            style={{
              left: `${(offsetX / sheetW) * 100}%`,
              top: `${(offsetY / sheetH) * 100}%`,
              width: `${((cols * itemW + (cols - 1) * gap) / sheetW) * 100}%`,
              height: `${((rows * itemH + (rows - 1) * gap) / sheetH) * 100}%`,
            }}
          />
        )}
      </div>
    </div>
  )
}

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100)
}
