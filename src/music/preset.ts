import { generateMelody } from './melody';
import type {
  BassMode,
  ChordBlock,
  ChordQuality,
  DrumPattern,
  GuitarPattern,
  Mixer,
  Project,
  Section,
  SectionKind,
} from './types';
import { mod12 } from './theory';

export const SECTION_META: Record<SectionKind, { ko: string; en: string }> = {
  intro: { ko: '인트로', en: 'Intro' },
  verse: { ko: '벌스', en: 'Verse' },
  prechorus: { ko: '프리코러스', en: 'Pre-Chorus' },
  chorus: { ko: '후렴', en: 'Chorus' },
  bridge: { ko: '브릿지', en: 'Bridge' },
  interlude: { ko: '인터루드', en: 'Interlude' },
  outro: { ko: '아웃트로', en: 'Outro' },
};

export const PATTERN_META: Record<GuitarPattern, { ko: string; en: string }> = {
  arpeggio: { ko: '부드러운 아르페지오', en: 'Gentle Arpeggio' },
  lullaby: { ko: '자장가 피킹', en: 'Lullaby Picking' },
  strum: { ko: '소프트 스트럼', en: 'Soft Strum' },
};

export const BASS_META: Record<BassMode, { ko: string; en: string }> = {
  root: { ko: '루트', en: 'Root' },
  walking: { ko: '워킹 베이스', en: 'Walking Bass' },
  pedal: { ko: '페달 베이스', en: 'Pedal Bass' },
};

export const SECTION_KINDS: SectionKind[] = [
  'intro',
  'verse',
  'prechorus',
  'chorus',
  'bridge',
  'interlude',
  'outro',
];

function channel(volume: number, pan: number) {
  return { volume, pan, mute: false, solo: false };
}

export function defaultMixer(): Mixer {
  return {
    guitar: channel(0.64, -0.18),
    bass: channel(0.58, 0),
    drums: channel(0.42, 0.08),
    pad: channel(0.3, 0.22),
    lead: channel(0.5, -0.06),
    reverb: 0.32,
    width: 0.62,
    humanize: 0.22,
    swing: 0.12,
  };
}

export function defaultDrums(): DrumPattern {
  return {
    kick: [true, false, false, false, false, false, true, false, false, false, false, false],
    brush: [false, false, true, false, true, false, false, false, true, false, true, true],
    tom: [false, false, false, false, false, false, false, false, false, false, false, true],
  };
}

function chord(key: number, offset: number, quality: ChordQuality, bars: number): ChordBlock {
  return {
    id: crypto.randomUUID(),
    root: mod12(key + offset),
    quality,
    bars,
    slashBass: null,
  };
}

export function createSection(kind: SectionKind, key: number): Section {
  const section: Section = {
    id: crypto.randomUUID(),
    kind,
    chords: [],
    bassMode: 'root',
    guitarPattern: 'arpeggio',
    playGuitar: true,
    playBass: true,
    playDrums: true,
    playPad: true,
  };

  switch (kind) {
    case 'intro':
      section.guitarPattern = 'lullaby';
      section.playDrums = false;
      section.chords = [chord(key, 0, 'maj7', 4)];
      break;
    case 'verse':
      section.bassMode = 'walking';
      section.chords = [chord(key, 0, 'maj7', 4), chord(key, 5, 'add9', 4)];
      break;
    case 'prechorus':
      section.chords = [chord(key, 2, 'm7', 2), chord(key, 7, '7', 2)];
      break;
    case 'chorus':
      section.bassMode = 'pedal';
      section.chords = [chord(key, 0, 'maj', 4), chord(key, 5, 'maj7', 4)];
      break;
    case 'bridge':
      section.chords = [
        chord(key, 4, 'm7', 2),
        chord(key, 9, '7', 2),
        chord(key, 2, 'm7', 2),
        chord(key, 7, '7', 2),
        chord(key, 0, 'maj', 2),
      ];
      break;
    case 'interlude':
      section.guitarPattern = 'strum';
      section.chords = [chord(key, 5, 'add9', 4), chord(key, 0, 'maj7', 4)];
      break;
    case 'outro':
      section.guitarPattern = 'lullaby';
      section.playBass = false;
      section.playDrums = false;
      section.chords = [chord(key, 0, 'maj7', 4)];
      break;
    default:
      section.chords = [chord(key, 0, 'maj7', 4)];
  }
  return section;
}

/** E Major, 117 BPM, 3/4 — the summer-night ballad that opens the app. */
export function createSummerNightProject(): Project {
  const key = 4;
  const order: SectionKind[] = ['verse', 'prechorus', 'chorus', 'bridge', 'outro'];
  const sections = order.map((kind) => createSection(kind, key));
  const melody = sections.flatMap((section, index) => generateMelody(section, key, 1000 + index * 97));
  return {
    version: 1,
    name: '여름밤 3/4',
    key,
    bpm: 117,
    sections,
    melody,
    drums: defaultDrums(),
    mixer: defaultMixer(),
  };
}
