import { useEffect, useRef, useState } from 'react';

export default function TasksTab({
  tasks = [],
  stats = { total: 0, remaining: 0, done: 0 },
  busy = false,
  err = '',
  is_active = false,
  on_clear_err,
  on_add,
  on_toggle,
  on_remove,
  on_clear_done,
}) {
  const [draft, set_draft] = useState('');
  const input_ref = useRef(null);

  useEffect(() => {
    if (!is_active) {
      input_ref.current?.blur();
    }
  }, [is_active]);

  const handle_submit = async (e) => {
    e.preventDefault();
    const val = draft.trim();
    if (!val || busy) return;
    const res = await on_add?.(val);
    if (res?.ok) {
      set_draft('');
    }
  };

  return (
    <div className="tasks_wrap">
      <div className="tasks_head">
        <div className="tasks_title_group">
          <span className="tasks_title">Tasks</span>
          {stats.total > 0 && (
            <span className="tasks_badge">
              {stats.remaining}/{stats.total}
            </span>
          )}
        </div>
        <button
          type="button"
          className="tasks_clear_btn"
          data-no-swipe="true"
          disabled={busy || stats.done === 0}
          onClick={() => on_clear_done?.()}
        >
          Clear Done
        </button>
      </div>

      <form
        className="tasks_form"
        onSubmit={handle_submit}
        data-no-swipe="true"
      >
        <input
          ref={input_ref}
          type="text"
          aria-label="New task"
          className="tasks_input"
          value={draft}
          maxLength={160}
          placeholder="Add a quick task..."
          onChange={(e) => {
            set_draft(e.target.value);
            if (err) on_clear_err?.();
          }}
        />
        <button
          type="submit"
          className="tasks_add_btn"
          disabled={busy || !draft.trim()}
        >
          Add
        </button>
      </form>

      {tasks.length === 0 ? (
        <div className="tasks_empty">No tasks yet — add one above</div>
      ) : (
        <div className="tasks_list">
          {tasks.map((task) => (
            <div
              key={task.id}
              className={`tasks_row${task.done ? ' is_done' : ''}`}
            >
              <button
                type="button"
                className="tasks_toggle"
                data-no-swipe="true"
                disabled={busy}
                aria-pressed={task.done}
                onClick={() => on_toggle?.(task.id)}
              >
                <span className="tasks_check" aria-hidden="true">
                  {task.done && (
                    <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                      <path
                        d="M2.2 6.2 4.8 8.8 9.8 3.4"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </span>
                <span className="tasks_text" title={task.text}>
                  {task.text}
                </span>
              </button>

              <button
                type="button"
                className="tasks_del"
                data-no-swipe="true"
                aria-label={`Delete task ${task.text}`}
                disabled={busy}
                onClick={() => on_remove?.(task.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      {err && <div className="tasks_err">{err}</div>}
    </div>
  );
}
