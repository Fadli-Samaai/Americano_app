interface Option {
  id: string;
  label: string;
}

export function SegmentedControl({
  options,
  value,
  onChange,
  compact = false,
}: {
  options: Option[];
  value: string;
  onChange: (v: string) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex p-0.5 rounded-[10px]${compact ? ' shrink-0 whitespace-nowrap' : ''}`}
      style={{
        background: 'rgba(255,255,255,0.06)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(255,255,255,0.10)',
      }}
    >
      {options.map(opt => (
        <button
          key={opt.id}
          onClick={() => onChange(opt.id)}
          className={`relative transition-all duration-200 active:scale-[0.97] rounded-[8px]${
            compact
              ? ' px-3 py-1.5 text-xs font-semibold shrink-0 whitespace-nowrap'
              : ' flex-1 py-1.5 text-sm font-medium'
          }`}
          style={
            opt.id === value
              ? {
                  color: '#FFFFFF',
                  background: 'rgba(255,255,255,0.18)',
                  boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.30), 0 2px 8px rgba(0,0,0,0.25)',
                }
              : { color: '#8E8E93' }
          }
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
