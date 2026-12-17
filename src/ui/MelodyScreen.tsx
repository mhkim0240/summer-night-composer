import { useMemo } from 'react';
import { cellsFromNotes } from '../music/melody';
import { SECTION_META } from '../music/preset';
import { BEATS_PER_BAR } from '../music/types';
import { chordAtBeat, chordSymbol, PITCH_NAMES, rollPitches, sectionBeats, tensionKind } from '../music/theory';
import { useSelectedSection, useStore } from '../state/store';
import { engine } from '../audio/engine';

export function MelodyScreen() {
  const store = useStore();
  const section = useSelectedSection();
  const beats = sectionBeats(section);
  const eighths = beats * 2;
  const rows = useMemo(() => rollPitches(store.project.key), [store.project.key]);
  const occupied = useMemo(() => {
    const cells = cellsFromNotes(store.project.melody.filter((note) => note.sectionId === section.id));
    return new Set(cells.map((cell) => `${cell.midi}:${cell.eighth}`));
  }, [store.project.melody, section.id]);

  const bars = Array.from({ length: beats / BEATS_PER_BAR }, (_, bar) => {
    const chord = chordAtBeat(section, bar * BEATS_PER_BAR);
    return chordSymbol(chord.root, chord.quality, chord.slashBass);
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex gap-1.5 overflow-x-auto px-3 pt-3">
        {store.project.sections.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => store.selectSection(item.id)}
            className={`h-9 shrink-0 rounded-full px-3 text-sm touch-manipulation ${
              item.id === section.id ? 'bg-amber-400 text-night-950' : 'bg-night-800 text-moon-100'
            }`}
          >
            {SECTION_META[item.kind].ko}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <p className="text-xs text-moon-300">3/4 스케일 피아노 롤 · 9th / △7 강조</p>
        <button
          type="button"
          className="h-10 shrink-0 rounded-full bg-amber-400 px-3 text-sm font-medium text-night-950 touch-manipulation"
          onClick={() => {
            const hasNotes = store.project.melody.some((note) => note.sectionId === section.id);
            if (hasNotes && !window.confirm('이 구간의 멜로디를 새 아이디어로 바꿀까요?')) return;
            store.generateMelody();
            store.flash('멜로디 아이디어를 만들었습니다.');
          }}
        >
          멜로디 아이디어 생성
        </button>
      </div>
      <div className="roll-scroll min-h-0 flex-1 overflow-auto px-3 pb-3">
        <div className="inline-grid" style={{ gridTemplateColumns: `4.75rem repeat(${eighths}, 2rem)` }}>
          <div className="sticky left-0 z-20 bg-night-950" />
          {bars.map((symbol, bar) => (
            <div
              key={`${section.id}-bar-${bar}`}
              className="col-span-6 truncate border-b border-white/10 px-1 pb-1 text-[11px] text-amber-200"
            >
              {symbol}
            </div>
          ))}
          <div className="sticky left-0 z-20 bg-night-950" />
          {Array.from({ length: eighths }, (_, eighth) => (
            <div key={eighth} className="pb-1 text-center text-[10px] text-moon-400">
              {(eighth % 6) % 2 === 0 ? (eighth % 6) / 2 + 1 : '·'}
            </div>
          ))}
          {rows.map((midi) => {
            const tension = tensionKind(midi, store.project.key);
            const octave = Math.floor(midi / 12) - 1;
            return (
              <Row
                key={midi}
                label={`${PITCH_NAMES[midi % 12]}${octave}${tension === 'ninth' ? ' · 9' : tension === 'maj7' ? ' · △7' : ''}`}
                tension={tension !== null}
                eighths={eighths}
                midi={midi}
                occupied={occupied}
                onToggle={(eighth) => {
                  store.toggleCell(midi, eighth);
                  if (!occupied.has(`${midi}:${eighth}`)) void engine.preview(midi);
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  tension,
  eighths,
  midi,
  occupied,
  onToggle,
}: {
  label: string;
  tension: boolean;
  eighths: number;
  midi: number;
  occupied: Set<string>;
  onToggle: (eighth: number) => void;
}) {
  return (
    <>
      <div
        className={`sticky left-0 z-10 flex h-8 items-center border-t border-white/5 bg-night-900 pr-1 text-[10px] ${
          tension ? 'text-amber-300' : 'text-moon-300'
        }`}
      >
        {label}
      </div>
      {Array.from({ length: eighths }, (_, eighth) => {
        const on = occupied.has(`${midi}:${eighth}`);
        const downbeat = eighth % 6 === 0;
        return (
          <button
            key={eighth}
            type="button"
            aria-label={`${label} ${eighth}`}
            aria-pressed={on}
            onClick={() => onToggle(eighth)}
            className={`h-8 border-t border-l border-white/5 touch-manipulation ${
              on ? 'bg-amber-400' : downbeat ? 'bg-night-700' : tension ? 'bg-night-800' : 'bg-night-900'
            }`}
          />
        );
      })}
    </>
  );
}
