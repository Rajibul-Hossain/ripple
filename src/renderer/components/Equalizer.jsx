export default function Equalizer({
  playing = false,
  size = 'md',
  meter = null,
}) {
  const p = playing ? Math.max(0, Math.min(1, Number(meter?.peak) || 0)) : 0;
  const l = playing ? Math.max(0, Math.min(1, Number(meter?.left) || p)) : 0;
  const r = playing ? Math.max(0, Math.min(1, Number(meter?.right) || p)) : 0;
  const has_live_meter = playing && (p > 0.01 || l > 0.01 || r > 0.01);

  const cls = [
    'eq_bars',
    `eq_${size}`,
    playing ? 'is_playing' : '',
    has_live_meter ? 'is_live_meter' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const scales = has_live_meter
    ? [
        Math.max(0.2, Math.min(1, l * 1.15)),
        Math.max(0.25, Math.min(1, p * 1.25)),
        Math.max(0.22, Math.min(1, r * 1.18)),
        Math.max(0.18, Math.min(1, ((l + r) * 0.5) * 1.05)),
      ]
    : [null, null, null, null];

  return (
    <span className={cls} aria-hidden="true">
      {scales.map((scale, i) => (
        <span
          key={i}
          className={`eq_bar eq_b${i + 1}`}
          style={
            scale !== null
              ? { transform: `scaleY(${scale.toFixed(3)})` }
              : undefined
          }
        />
      ))}
    </span>
  );
}