interface Option {
  id: string;
  label: string;
}

export function SegmentedControl({
  options,
  value,
  onChange,
}: {
  options: Option[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex bg-ios-surface p-0.5 rounded-[10px]">
      {options.map(opt => (
        <button
          key={opt.id}
          onClick={() => onChange(opt.id)}
          className={`flex-1 py-1.5 text-sm font-medium rounded-[8px] transition-all duration-200 ${
            opt.id === value
              ? 'bg-ios-elevated text-ios-l1 shadow-sm'
              : 'text-ios-l2'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
