import { defaultDrums, defaultMixer } from './preset';
import type {
  BassMode,
  ChannelStrip,
  ChordBlock,
  ChordQuality,
  DrumPattern,
  GuitarPattern,
  MelodyNote,
  Mixer,
  Project,
  Section,
  SectionKind,
  TrackId,
} from './types';
import { DRUM_STEPS } from './types';
import { mod12 } from './theory';

const KINDS = new Set<SectionKind>(['intro', 'verse', 'prechorus', 'chorus', 'bridge', 'interlude', 'outro']);
const QUALITIES = new Set<ChordQuality>(['maj', 'maj7', 'add9', 'm', 'm7', '7']);
const BASS = new Set<BassMode>(['root', 'walking', 'pedal']);
const PATTERNS = new Set<GuitarPattern>(['arpeggio', 'lullaby', 'strum']);
const TRACKS: TrackId[] = ['guitar', 'bass', 'drums', 'pad', 'lead'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function channel(value: unknown, fallback: ChannelStrip): ChannelStrip {
  if (!isRecord(value)) return fallback;
  return {
    volume: clamp(typeof value.volume === 'number' ? value.volume : fallback.volume, 0, 1),
    pan: clamp(typeof value.pan === 'number' ? value.pan : fallback.pan, -1, 1),
    mute: bool(value.mute, false),
    solo: bool(value.solo, false),
  };
}

function mixer(value: unknown): Mixer {
  const fallback = defaultMixer();
  if (!isRecord(value)) return fallback;
  const next = { ...fallback };
  for (const track of TRACKS) next[track] = channel(value[track], fallback[track]);
  next.reverb = clamp(typeof value.reverb === 'number' ? value.reverb : fallback.reverb, 0, 1);
  next.width = clamp(typeof value.width === 'number' ? value.width : fallback.width, 0, 1);
  next.humanize = clamp(typeof value.humanize === 'number' ? value.humanize : fallback.humanize, 0, 1);
  next.swing = clamp(typeof value.swing === 'number' ? value.swing : fallback.swing, 0, 1);
  return next;
}

function drums(value: unknown): DrumPattern {
  const fallback = defaultDrums();
  if (!isRecord(value)) return fallback;
  const row = (input: unknown, backup: boolean[]): boolean[] => {
    if (!Array.isArray(input) || input.length !== DRUM_STEPS || input.some((step) => typeof step !== 'boolean')) {
      return backup;
    }
    return input;
  };
  return {
    kick: row(value.kick, fallback.kick),
    tom: row(value.tom, fallback.tom),
    brush: row(value.brush, fallback.brush),
  };
}

function chord(value: unknown): ChordBlock | null {
  if (!isRecord(value)) return null;
  if (typeof value.root !== 'number' || typeof value.quality !== 'string' || typeof value.bars !== 'number') return null;
  if (!QUALITIES.has(value.quality as ChordQuality)) return null;
  const slash = value.slashBass;
  return {
    id: typeof value.id === 'string' ? value.id : crypto.randomUUID(),
    root: mod12(value.root),
    quality: value.quality as ChordQuality,
    bars: clamp(Math.round(value.bars), 1, 16),
    slashBass: typeof slash === 'number' ? mod12(slash) : null,
  };
}

function section(value: unknown): Section | null {
  if (!isRecord(value) || typeof value.kind !== 'string' || !KINDS.has(value.kind as SectionKind)) return null;
  if (!Array.isArray(value.chords)) return null;
  const chords = value.chords.map(chord).filter((item): item is ChordBlock => item !== null);
  if (chords.length === 0) return null;
  return {
    id: typeof value.id === 'string' ? value.id : crypto.randomUUID(),
    kind: value.kind as SectionKind,
    chords,
    bassMode: BASS.has(value.bassMode as BassMode) ? (value.bassMode as BassMode) : 'root',
    guitarPattern: PATTERNS.has(value.guitarPattern as GuitarPattern)
      ? (value.guitarPattern as GuitarPattern)
      : 'arpeggio',
    playGuitar: bool(value.playGuitar, true),
    playBass: bool(value.playBass, true),
    playDrums: bool(value.playDrums, true),
    playPad: bool(value.playPad, true),
  };
}

export function sanitizeProject(value: unknown): Project | null {
  if (!isRecord(value) || value.version !== 1 || typeof value.key !== 'number' || typeof value.bpm !== 'number') {
    return null;
  }
  if (!Array.isArray(value.sections)) return null;
  const sections = value.sections.map(section).filter((item): item is Section => item !== null);
  if (sections.length === 0) return null;
  const ids = new Set(sections.map((item) => item.id));
  const melody: MelodyNote[] = [];
  if (Array.isArray(value.melody)) {
    for (const note of value.melody) {
      if (!isRecord(note)) continue;
      if (typeof note.sectionId !== 'string' || !ids.has(note.sectionId)) continue;
      if (typeof note.midi !== 'number' || typeof note.startBeat !== 'number' || typeof note.durationBeats !== 'number') {
        continue;
      }
      melody.push({
        id: typeof note.id === 'string' ? note.id : crypto.randomUUID(),
        sectionId: note.sectionId,
        midi: clamp(Math.round(note.midi), 0, 127),
        startBeat: Math.max(0, note.startBeat),
        durationBeats: clamp(note.durationBeats, 0.5, 16),
      });
    }
  }
  return {
    version: 1,
    name: typeof value.name === 'string' && value.name.trim() ? value.name.trim().slice(0, 80) : '여름밤 3/4',
    key: mod12(value.key),
    bpm: clamp(Math.round(value.bpm), 40, 200),
    sections,
    melody,
    drums: drums(value.drums),
    mixer: mixer(value.mixer),
  };
}

export function projectToJson(project: Project): string {
  return JSON.stringify(project, null, 2);
}

export function projectFromJson(text: string): Project | null {
  try {
    return sanitizeProject(JSON.parse(text) as unknown);
  } catch {
    return null;
  }
}
