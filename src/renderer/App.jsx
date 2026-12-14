import { useState } from 'react';

export default function App() {
  const [hovered, set_hovered] = useState(false);

  const on_enter = () => {
    set_hovered(true);
    window.ripple?.set_ignore_mouse(false);
  };

  const on_leave = () => {
    set_hovered(false);
    window.ripple?.set_ignore_mouse(true);
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
      <div
        onMouseEnter={on_enter}
        onMouseLeave={on_leave}
        style={{
          width: hovered ? 260 : 124,
          height: hovered ? 42 : 30,
          borderRadius: 999,
          background: '#0b0b0c',
          color: '#f5f5f7',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 12,
          fontWeight: 600,
          boxShadow: '0 6px 20px rgba(0, 0, 0, 0.35)',
          transition:
            'width 220ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          cursor: 'pointer',
        }}
      >
        {hovered ? 'Ripple Active' : 'Ripple'}
      </div>
    </div>
  );
}
