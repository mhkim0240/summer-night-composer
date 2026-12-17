import { BASS_META, PATTERN_META, SECTION_KINDS, SECTION_META } from '../music/preset';
import type { BassMode, ChordQuality, GuitarPattern, SectionKind } from '../music/types';
import { chordSymbol, diatonicChords, keyLabel, sectionBeats } from '../music/theory';
import { useSelectedChord, useSelectedSection, useStore } from '../state/store';
import { PITCH_NAMES } from '../music/theory';

const QUALITIES: ChordQuality[] = ['maj', 'maj7', 'add9', 'm', 'm7', '7'];

export function ArrangeScreen() {
  const store = useStore();
  const section = useSelectedSection();
  const chord = useSelectedChord();
  const suggestions = diatonicChords(store.project.key);

  return (
    <div className="h-full space-y-4 overflow-y-auto px-3 py-3">
      <div>
        <p className="mb-2 text-xs text-moon-300">조옮김 · {keyLabel(store.project.key)}</p>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {PITCH_NAMES.map((name, index) => (
            <button
              key={name}
              type="button"
              onClick={() => store.setKey(index)}
              className={`h-10 min-w-10 rounded-full px-2 text-sm touch-manipulation ${
                store.project.key === index ? 'bg-amber-400 text-night-950' : 'bg-night-800 text-moon-100'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {store.project.sections.map((item, index) => {
          const active = item.id === section.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => store.selectSection(item.id)}
              className={`min-w-[8.5rem] rounded-2xl border px-3 py-2 text-left touch-manipulation ${
                active ? 'border-amber-400 bg-night-700' : 'border-white/10 bg-night-800'
              }`}
            >
              <p className="text-[11px] text-moon-300">
                {index + 1} · {SECTION_META[item.kind].en}
              </p>
              <p className="text-sm font-medium">{SECTION_META[item.kind].ko}</p>
              <p className="mt-1 truncate text-[11px] text-amber-200">
                {item.chords.map((block) => chordSymbol(block.root, block.quality, block.slashBass)).join(' ')}
              </p>
              <p className="text-[11px] text-moon-400">{sectionBeats(item) / 3}마디</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <button type="button" className="action" onClick={() => store.duplicate()}>
          복제
        </button>
        <button type="button" className="action" onClick={() => store.move(-1)}>
          앞으로
        </button>
        <button type="button" className="action" onClick={() => store.move(1)}>
          뒤로
        </button>
        <button
          type="button"
          className="action"
          onClick={() => {
            if (store.project.sections.length <= 1) {
              store.flash('마지막 구간은 지울 수 없습니다.');
              return;
            }
            if (window.confirm(`${SECTION_META[section.kind].ko} 구간을 삭제할까요?`)) store.removeSection();
          }}
        >
          삭제
        </button>
      </div>

      <KindPicker onPick={store.addSection} />

      <section className="rounded-2xl bg-night-800 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium">
            {SECTION_META[section.kind].ko}{' '}
            <span className="text-moon-300">{SECTION_META[section.kind].en}</span>
          </h2>
          <button type="button" className="text-xs text-amber-300 touch-manipulation" onClick={store.addChordToSection}>
            + 코드
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {section.chords.map((block) => {
            const active = block.id === chord.id;
            return (
              <button
                key={block.id}
                type="button"
                onClick={() => store.selectChord(block.id)}
                className={`h-16 rounded-xl px-3 text-left touch-manipulation ${
                  active ? 'bg-amber-400 text-night-950' : 'bg-night-700 text-moon-100'
                }`}
                style={{ minWidth: `${3.2 + block.bars * 0.7}rem` }}
              >
                <span className="block text-sm font-semibold">
                  {chordSymbol(block.root, block.quality, block.slashBass)}
                </span>
                <span className={`text-[11px] ${active ? 'text-night-800' : 'text-moon-300'}`}>{block.bars}마디</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUALITIES.map((quality) => (
            <button
              key={quality}
              type="button"
              onClick={() => store.setQuality(quality)}
              className={`h-10 rounded-full px-3 text-sm touch-manipulation ${
                chord.quality === quality ? 'bg-moon-200 text-night-950' : 'bg-night-700 text-moon-100'
              }`}
            >
              {quality}
            </button>
          ))}
          <button
            type="button"
            onClick={store.toggleSlash}
            className={`h-10 rounded-full px-3 text-sm touch-manipulation ${
              chord.slashBass != null ? 'bg-amber-300 text-night-950' : 'bg-night-700 text-moon-100'
            }`}
          >
            slash bass
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-moon-300">길이</span>
          <div className="flex items-center gap-2">
            <button type="button" className="step" onClick={() => store.setBars(chord.bars - 1)} aria-label="마디 줄이기">
              −
            </button>
            <span className="w-12 text-center tabular-nums">{chord.bars}마디</span>
            <button type="button" className="step" onClick={() => store.setBars(chord.bars + 1)} aria-label="마디 늘리기">
              +
            </button>
            <button
              type="button"
              className="text-xs text-moon-300 touch-manipulation"
              onClick={() => {
                if (section.chords.length <= 1) {
                  store.flash('구간에 코드가 하나 남아 있어야 합니다.');
                  return;
                }
                store.removeChord();
              }}
            >
              코드 삭제
            </button>
          </div>
        </div>
      </section>

      <section>
        <p className="mb-2 text-xs text-moon-300">다이아토닉 제안 · {keyLabel(store.project.key)}</p>
        <div className="flex gap-1.5 overflow-x-auto">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.roman}
              type="button"
              onClick={() => store.applySuggestion(suggestion.root, suggestion.quality)}
              className="h-14 min-w-[4.5rem] rounded-xl bg-night-800 px-2 text-left touch-manipulation"
            >
              <span className="block text-[10px] text-moon-300">{suggestion.roman}</span>
              <span className="text-sm text-amber-200">{suggestion.symbol}</span>
            </button>
          ))}
        </div>
      </section>

      <ChoiceRow
        label="베이스"
        value={section.bassMode}
        options={(Object.keys(BASS_META) as BassMode[]).map((id) => ({ id, label: BASS_META[id].ko }))}
        onChange={store.setBassMode}
      />
      <ChoiceRow
        label="기타 패턴"
        value={section.guitarPattern}
        options={(Object.keys(PATTERN_META) as GuitarPattern[]).map((id) => ({
          id,
          label: PATTERN_META[id].ko,
        }))}
        onChange={store.setPattern}
      />

      <div className="grid grid-cols-4 gap-1.5 pb-2">
        {(
          [
            ['playGuitar', '기타'],
            ['playBass', '베이스'],
            ['playDrums', '드럼'],
            ['playPad', '패드'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => store.patchSection({ [key]: !section[key] })}
            className={`h-11 rounded-xl text-sm touch-manipulation ${
              section[key] ? 'bg-amber-400/90 text-night-950' : 'bg-night-800 text-moon-300 line-through'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function KindPicker({ onPick }: { onPick: (kind: SectionKind) => void }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto">
      {SECTION_KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          onClick={() => onPick(kind)}
          className="h-9 shrink-0 rounded-full bg-night-800 px-3 text-xs text-moon-100 touch-manipulation"
        >
          + {SECTION_META[kind].ko}
        </button>
      ))}
    </div>
  );
}

function ChoiceRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs text-moon-300">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={`h-10 rounded-full px-3 text-sm touch-manipulation ${
              value === option.id ? 'bg-moon-200 text-night-950' : 'bg-night-800 text-moon-100'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
