import type { ChordBlock, ChordQuality, Section } from './types';
import { BEATS_PER_BAR } from './types';

export const PITCH_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

/** Enharmonic spellings accepted by MIDI key-signature meta events. */
export const KEY_SIGNATURE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];

export const CHORD_INTERVALS: Record<ChordQuality, number[]> = {
  maj: [0, 4, 7],
  maj7: [0, 4, 7, 11],
  add9: [0, 4, 7, 14],
  m: [0, 3, 7],
  m7: [0, 3, 7, 10],
  '7': [0, 4, 7, 10],
};

const QUALITY_SYMBOL: Record<ChordQuality, string> = {
  maj: '',
  maj7: 'maj7',
  add9: 'add9',
  m: 'm',
  m7: 'm7',
  '7': '7',
};

export function mod12(value: number): number {
  return ((value % 12) + 12) % 12;
}

export function majorScale(key: number): number[] {
  return MAJOR_STEPS.map((step) => mod12(key + step));
}

export function isDiatonic(midi: number, key: number): boolean {
  return MAJOR_STEPS.includes(mod12(midi - key));
}

export function tensionKind(midi: number, key: number): 'ninth' | 'maj7' | null {
  const rel = mod12(midi - key);
  if (rel === 2) return 'ninth';
  if (rel === 11) return 'maj7';
  return null;
}

export function midiNear(pitchClass: number, center: number): number {
  const base = mod12(pitchClass);
  let best = base;
  let bestDist = Infinity;
  for (let octave = 0; octave <= 10; octave += 1) {
    const midi = base + octave * 12;
    const dist = Math.abs(midi - center);
    if (dist < bestDist) {
      best = midi;
      bestDist = dist;
    }
  }
  return best;
}

export function chordSymbol(root: number, quality: ChordQuality, slashBass?: number | null): string {
  const symbol = `${PITCH_NAMES[mod12(root)]}${QUALITY_SYMBOL[quality]}`;
  if (slashBass == null || mod12(slashBass) === mod12(root)) return symbol;
  return `${symbol}/${PITCH_NAMES[mod12(slashBass)]}`;
}

export function chordPitchClasses(chord: ChordBlock): number[] {
  return CHORD_INTERVALS[chord.quality].map((interval) => mod12(chord.root + interval));
}

export function slashThird(chord: ChordBlock): number {
  const interval = chord.quality === 'm' || chord.quality === 'm7' ? 3 : 4;
  return mod12(chord.root + interval);
}

export function sectionBeats(section: Section): number {
  return section.chords.reduce((sum, chord) => sum + chord.bars * BEATS_PER_BAR, 0);
}

export function songLengthBeats(sections: Section[]): number {
  return sections.reduce((sum, section) => sum + sectionBeats(section), 0);
}

export function chordAtBeat(section: Section, beat: number): ChordBlock {
  let cursor = 0;
  for (const chord of section.chords) {
    const length = chord.bars * BEATS_PER_BAR;
    if (beat < cursor + length) return chord;
    cursor += length;
  }
  return section.chords[section.chords.length - 1];
}

export interface DiatonicChord {
  roman: string;
  root: number;
  quality: ChordQuality;
  symbol: string;
}

export function diatonicChords(key: number): DiatonicChord[] {
  const specs: { off: number; quality: ChordQuality; roman: string }[] = [
    { off: 0, quality: 'maj7', roman: 'I' },
    { off: 2, quality: 'm7', roman: 'ii' },
    { off: 4, quality: 'm7', roman: 'iii' },
    { off: 5, quality: 'add9', roman: 'IV' },
    { off: 7, quality: '7', roman: 'V' },
    { off: 9, quality: 'm7', roman: 'vi' },
  ];
  return specs.map((spec) => {
    const root = mod12(key + spec.off);
    return {
      roman: spec.roman,
      root,
      quality: spec.quality,
      symbol: chordSymbol(root, spec.quality),
    };
  });
}

export function keyLabel(key: number): string {
  return `${PITCH_NAMES[mod12(key)]} Major`;
}

/**
 * Walk from `startPc` toward `nextPc` across `bars` bars.
 * A 4-bar climb of a fourth (E→A in E major) becomes E–F#–G#–A.
 * A 4-bar drop of a third becomes a root–second–root turnaround (A–B–A).
 */
export function walkingPitchClasses(
  startPc: number,
  nextPc: number | null,
  bars: number,
  key: number,
): number[] {
  const scale = majorScale(key);
  const from = scale.indexOf(mod12(startPc));
  if (bars <= 0) return [];
  if (from < 0) {
    return Array.from({ length: bars }, () => mod12(startPc));
  }
  if (nextPc == null) {
    return Array.from({ length: bars }, () => scale[from]);
  }
  const to = scale.indexOf(mod12(nextPc));
  if (to < 0) {
    const held = Array.from({ length: bars }, () => scale[from]);
    held[bars - 1] = mod12(nextPc);
    return held;
  }
  const ascending = (to - from + 7) % 7;
  const descending = (from - to + 7) % 7;
  if (ascending !== 0 && ascending + 1 === bars) {
    return Array.from({ length: bars }, (_, index) => scale[(from + index) % 7]);
  }
  if ((descending === 2 || ascending === 0) && bars >= 3) {
    const second = scale[(from + 1) % 7];
    return Array.from({ length: bars }, (_, index) => (index === bars - 2 ? second : scale[from]));
  }
  const approach = scale[(to - 1 + 7) % 7];
  return Array.from({ length: bars }, (_, index) => (index === bars - 1 ? approach : scale[from]));
}

export function nextChordRoot(section: Section, chordIndex: number, following: Section | undefined): number | null {
  const upcoming = section.chords[chordIndex + 1];
  if (upcoming) return upcoming.slashBass ?? upcoming.root;
  const nextChord = following?.chords[0];
  if (!nextChord) return null;
  return nextChord.slashBass ?? nextChord.root;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function quantizeEighth(beat: number): number {
  return Math.round(beat * 2) / 2;
}

export function rollPitches(key: number): number[] {
  const tonic = midiNear(key, 64);
  const rows: number[] = [];
  for (let midi = tonic - 12; midi <= tonic + 19; midi += 1) {
    if (isDiatonic(midi, key)) rows.push(midi);
  }
  return rows.sort((a, b) => b - a);
}

export function locateBeat(
  sections: Section[],
  beat: number,
): { sectionIndex: number; beatInSection: number; barInSection: number } | null {
  if (sections.length === 0) return null;
  let cursor = 0;
  for (let index = 0; index < sections.length; index += 1) {
    const length = sectionBeats(sections[index]);
    if (beat < cursor + length || index === sections.length - 1) {
      const beatInSection = Math.max(0, Math.min(length, beat - cursor));
      return {
        sectionIndex: index,
        beatInSection,
        barInSection: Math.floor(beatInSection / BEATS_PER_BAR),
      };
    }
    cursor += length;
  }
  return null;
}
