import { keyLabel, locateBeat, songLengthBeats } from '../music/theory';
import { SECTION_META } from '../music/preset';
import { useStore } from '../state/store';

interface HeaderProps {
  playing: boolean;
  unlocked: boolean;
  seconds: number;
  onToggle: () => void;
}

export function Header({ playing, unlocked, seconds, onToggle }: HeaderProps) {
  const { project, setBpm } = useStore();
  const beats = seconds * (project.bpm / 60);
  const located = playing ? locateBeat(project.sections, beats) : null;
  const section = located ? project.sections[located.sectionIndex] : null;
  const totalBars = songLengthBeats(project.sections) / 3;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-night-950/95 px-3 pt-[max(env(safe-area-inset-top),10px)] backdrop-blur landscape:py-1">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggle}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-amber-400 text-night-950 shadow-glow touch-manipulation"
          aria-label={playing ? '정지' : '재생'}
        >
          {playing ? (
            <span className="flex gap-1">
              <i className="block h-5 w-1.5 rounded-sm bg-night-950" />
              <i className="block h-5 w-1.5 rounded-sm bg-night-950" />
            </span>
          ) : (
            <span className="ml-1 block h-0 w-0 border-y-[9px] border-l-[14px] border-y-transparent border-l-night-950" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="truncate text-sm font-semibold tracking-wide text-moon-100">여름밤 작곡기</p>
            <p className="shrink-0 text-xs text-moon-300">3/4 · {totalBars}마디</p>
          </div>
          <p className="mt-0.5 truncate text-xs text-amber-200">
            {section
              ? `${SECTION_META[section.kind].ko} · ${located ? located.barInSection + 1 : 1}마디`
              : unlocked
                ? `${keyLabel(project.key)} · 탭하면 재생`
                : '처음 탭하면 소리가 켜집니다'}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              className="h-8 w-8 rounded-lg bg-night-800 text-lg text-moon-100 touch-manipulation"
              onClick={() => setBpm(project.bpm - 1)}
              aria-label="BPM 낮추기"
            >
              −
            </button>
            <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-moon-300">
              <span className="w-14 shrink-0 tabular-nums text-moon-100">{project.bpm} BPM</span>
              <input
                type="range"
                min={60}
                max={160}
                value={project.bpm}
                onChange={(event) => setBpm(Number(event.target.value))}
                aria-label="BPM"
              />
            </label>
            <button
              type="button"
              className="h-8 w-8 rounded-lg bg-night-800 text-lg text-moon-100 touch-manipulation"
              onClick={() => setBpm(project.bpm + 1)}
              aria-label="BPM 높이기"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
