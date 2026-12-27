export function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="stat" role="group" aria-label={label}>
      <span>{label}</span><strong>{value}{unit && <small> {unit}</small>}</strong>
    </div>
  );
}
