import type { DrumPattern, TrackId } from '../music/types';
import { useStore } from '../state/store';

const LANES: { id: keyof DrumPattern; label: string }[] = [
  { id: 'kick', label: '소프트 킥' },
  { id: 'tom', label: '로우 탐' },
  { id: 'brush', label: '브러시/림' },
];

const CHANNELS: { id: TrackId; label: string }[] = [
  { id: 'guitar', label: '핑거피킹 기타' },
  { id: 'bass', label: '웜 베이스' },
  { id: 'drums', label: '어쿠스틱 드럼' },
  { id: 'pad', label: '드리미 패드' },
  { id: 'lead', label: '리드 멜로디' },
];

export function RhythmScreen() {
  const store = useStore();
  const { drums, mixer } = store.project;

  return (
    <div className="h-full space-y-4 overflow-y-auto px-3 py-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-medium">3/4 스텝 시퀀서</h2>
          <p className="text-xs text-moon-300">2마디 루프 · 8분음표</p>
        </div>
        <button type="button" className="h-10 rounded-full bg-night-800 px-3 text-sm touch-manipulation" onClick={store.resetDrums}>
          패턴 초기화
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl bg-night-800 p-2">
        <div className="mb-1 grid" style={{ gridTemplateColumns: '5.5rem repeat(12, minmax(1.7rem, 1fr))' }}>
          <span />
          {Array.from({ length: 12 }, (_, index) => (
            <span key={index} className="text-center text-[10px] text-moon-400">
              {index === 0 ? '1' : index === 6 ? '2' : index % 2 === 0 ? '·' : ''}
            </span>
          ))}
        </div>
        {LANES.map((lane) => (
          <div key={lane.id} className="grid items-center gap-y-1" style={{ gridTemplateColumns: '5.5rem repeat(12, minmax(1.7rem, 1fr))' }}>
            <span className="pr-1 text-[11px] text-moon-200">{lane.label}</span>
            {drums[lane.id].map((on, index) => (
              <button
                key={`${lane.id}-${index}`}
                type="button"
                aria-pressed={on}
                aria-label={`${lane.label} ${index + 1}`}
                onClick={() => store.toggleDrum(lane.id, index)}
                className={`m-0.5 h-9 rounded-md touch-manipulation ${
                  on ? 'bg-amber-400' : index % 6 === 0 ? 'bg-night-600' : 'bg-night-950'
                }`}
              />
            ))}
          </div>
        ))}
      </div>

      <section className="space-y-3">
        {CHANNELS.map((channel) => {
          const strip = mixer[channel.id];
          return (
            <div key={channel.id} className="rounded-2xl bg-night-800 p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="text-sm">{channel.label}</p>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => store.setChannel(channel.id, { mute: !strip.mute })}
                    className={`h-9 w-9 rounded-lg text-xs touch-manipulation ${strip.mute ? 'bg-rose-300 text-night-950' : 'bg-night-700'}`}
                  >
                    M
                  </button>
                  <button
                    type="button"
                    onClick={() => store.setChannel(channel.id, { solo: !strip.solo })}
                    className={`h-9 w-9 rounded-lg text-xs touch-manipulation ${strip.solo ? 'bg-amber-300 text-night-950' : 'bg-night-700'}`}
                  >
                    S
                  </button>
                </div>
              </div>
              <MixSlider
                label="Volume"
                min={0}
                max={1}
                step={0.01}
                value={strip.volume}
                display={`${Math.round(strip.volume * 100)}%`}
                onChange={(value) => store.setChannel(channel.id, { volume: value })}
              />
              <MixSlider
                label="Pan"
                min={-1}
                max={1}
                step={0.01}
                value={strip.pan}
                display={panLabel(strip.pan)}
                onChange={(value) => store.setChannel(channel.id, { pan: value })}
              />
            </div>
          );
        })}
      </section>

      <section className="space-y-2 rounded-2xl bg-night-800 p-3">
        <h2 className="text-sm font-medium">마스터</h2>
        <MixSlider label="Reverb" min={0} max={1} step={0.01} value={mixer.reverb} display={`${Math.round(mixer.reverb * 100)}%`} onChange={(value) => store.setMix({ reverb: value })} />
        <MixSlider label="Stereo Width" min={0} max={1} step={0.01} value={mixer.width} display={`${Math.round(mixer.width * 100)}%`} onChange={(value) => store.setMix({ width: value })} />
        <MixSlider label="Humanize" min={0} max={1} step={0.01} value={mixer.humanize} display={`${Math.round(mixer.humanize * 100)}%`} onChange={(value) => store.setMix({ humanize: value })} />
        <MixSlider label="Swing" min={0} max={1} step={0.01} value={mixer.swing} display={`${Math.round(mixer.swing * 100)}%`} onChange={(value) => store.setMix({ swing: value })} />
      </section>
    </div>
  );
}

function panLabel(pan: number): string {
  if (Math.abs(pan) < 0.05) return 'C';
  return pan < 0 ? `L ${Math.round(Math.abs(pan) * 100)}` : `R ${Math.round(pan * 100)}`;
}

function MixSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="mt-1 flex items-center gap-2 text-xs text-moon-300">
      <span className="w-24 shrink-0">{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} aria-label={label} />
      <span className="w-12 shrink-0 text-right tabular-nums text-moon-100">{display}</span>
    </label>
  );
}
