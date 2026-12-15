export default function Equalizer({ playing = false, size = 'md' }) {
  const cls = ['eq_bars', `eq_${size}`, playing ? 'is_playing' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <span className={cls} aria-hidden="true">
      <span className="eq_bar eq_b1" />
      <span className="eq_bar eq_b2" />
      <span className="eq_bar eq_b3" />
      <span className="eq_bar eq_b4" />
    </span>
  );
}
