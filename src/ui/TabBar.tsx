import type { TabId } from '../state/store';

const TABS: { id: TabId; label: string; hint: string }[] = [
  { id: 'arrange', label: '구성/코드', hint: 'Arrange' },
  { id: 'melody', label: '멜로디', hint: 'Melody' },
  { id: 'rhythm', label: '드럼/믹서', hint: 'Mix' },
  { id: 'export', label: '내보내기', hint: 'Export' },
];

export function TabBar({ tab, onChange }: { tab: TabId; onChange: (tab: TabId) => void }) {
  return (
    <nav className="grid grid-cols-4 border-t border-white/10 bg-night-900/95 pb-[max(env(safe-area-inset-bottom),6px)]">
      {TABS.map((item) => {
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`flex min-h-14 flex-col items-center justify-center px-1 touch-manipulation ${
              active ? 'text-amber-300' : 'text-moon-300'
            }`}
          >
            <span className="text-[13px] font-medium leading-tight">{item.label}</span>
            <span className="text-[10px] uppercase tracking-wider opacity-70">{item.hint}</span>
          </button>
        );
      })}
    </nav>
  );
}
