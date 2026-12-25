// Grafik batang sederhana berbasis CSS. Tidak butuh library tambahan.
export function Bars({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bars" role="img" aria-label={label}>
      {data.map((d) => (
        <div key={d.label} className="bar-col">
          <div className="bar" style={{ height: `${(d.value / max) * 100}%` }} title={`${d.label}: ${d.value}`} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  );
}
