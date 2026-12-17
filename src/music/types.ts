export const BEATS_PER_BAR = 3;
export const DRUM_STEPS = 12;

export type SectionKind =
  | 'intro'
  | 'verse'
  | 'prechorus'
  | 'chorus'
  | 'bridge'
  | 'interlude'
  | 'outro';

export type ChordQuality = 'maj' | 'maj7' | 'add9' | 'm' | 'm7' | '7';

export type BassMode = 'root' | 'walking' | 'pedal';

export type GuitarPattern = 'arpeggio' | 'lullaby' | 'strum';

export type TrackId = 'guitar' | 'bass' | 'drums' | 'pad' | 'lead';

export interface ChordBlock {
  id: string;
  /** Pitch class, C = 0. */
  root: number;
  quality: ChordQuality;
  bars: number;
  /** Pitch class of a slash bass note, or null for the chord root. */
  slashBass: number | null;
}

export interface Section {
  id: string;
  kind: SectionKind;
  chords: ChordBlock[];
  bassMode: BassMode;
  guitarPattern: GuitarPattern;
  playGuitar: boolean;
  playBass: boolean;
  playDrums: boolean;
  playPad: boolean;
}

export interface MelodyNote {
  id: string;
  sectionId: string;
  /** Quarter-note offset from the start of the section. */
  startBeat: number;
  durationBeats: number;
  midi: number;
}

export interface DrumPattern {
  kick: boolean[];
  tom: boolean[];
  brush: boolean[];
}

export interface ChannelStrip {
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
}

export interface Mixer {
  guitar: ChannelStrip;
  bass: ChannelStrip;
  drums: ChannelStrip;
  pad: ChannelStrip;
  lead: ChannelStrip;
  /** Wet send into the master reverb, 0–1. */
  reverb: number;
  /** Stereo widener amount, 0–1. 0.5 is unchanged. */
  width: number;
  /** Timing and velocity variation, 0–1. */
  humanize: number;
  /** Off-eighth delay toward a triplet feel, 0–1. */
  swing: number;
}

export interface Project {
  version: 1;
  name: string;
  /** Major key tonic pitch class, C = 0. */
  key: number;
  bpm: number;
  sections: Section[];
  melody: MelodyNote[];
  drums: DrumPattern;
  mixer: Mixer;
}

export type ScoreTrack = 'guitar' | 'bass' | 'pad' | 'lead' | 'kick' | 'tom' | 'brush';

export interface ScoreNote {
  track: ScoreTrack;
  midi: number;
  timeBeats: number;
  durationBeats: number;
  velocity: number;
}
