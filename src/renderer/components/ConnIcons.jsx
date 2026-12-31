export function WifiGlyph({
  connected = true,
  kind = 'wifi',
  signal = -1,
  size = 13,
}) {
  if (connected && kind === 'ethernet') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="3.5"
          y="4.5"
          width="17"
          height="13"
          rx="2.5"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M8.5 9v3.2M12 9v3.2M15.5 9v3.2M12 17.5v3"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (!connected) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2.5 9.2A14.5 14.5 0 0 1 8 6.4M12 5.6c3.7 0 7.1 1.4 9.5 3.6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
        <path
          d="M6.2 13.1c1.1-.8 2.4-1.3 3.8-1.5M14.8 11.9c1.1.3 2.1.7 3 1.2"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
        <circle cx="12" cy="18.6" r="1.4" fill="currentColor" opacity="0.55" />
        <path
          d="M3.5 3.5 20.5 20.5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  const strength = signal < 0 ? 100 : signal;
  const high_op = strength >= 68 ? 1 : 0.28;
  const mid_op = strength >= 34 ? 1 : 0.28;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 9.2C5.1 6.8 8.4 5.5 12 5.5s6.9 1.3 9.5 3.7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity={high_op}
      />
      <path
        d="M5.8 12.8c1.7-1.6 3.8-2.4 6.2-2.4s4.5.8 6.2 2.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity={mid_op}
      />
      <path
        d="M9.1 16.2c.8-.8 1.8-1.2 2.9-1.2s2.1.4 2.9 1.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="19.2" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function BluetoothGlyph({ on = false, connected = false, size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m6.8 7.5 10.2 9-4.8 4.2V3.3l4.8 4.2-10.2 9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={on ? 1 : 0.42}
      />
      {connected && (
        <>
          <circle cx="3.8" cy="12" r="1.3" fill="currentColor" />
          <circle cx="20.2" cy="12" r="1.3" fill="currentColor" />
        </>
      )}
      {!on && (
        <path
          d="M4 4l16 16"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
