import { tabs } from '../../shared/constants.js';
import TabDock from './TabDock.jsx';

function DefaultSlide({ tab, index, total }) {
  return (
    <div className="tab_placeholder">
      <span className="tab_placeholder_index">
        Tab {index + 1} / {total}
      </span>
      <span className="tab_placeholder_title">{tab.label}</span>
      <span className="tab_placeholder_hint">
        Drag or press Left / Right to swipe
      </span>
    </div>
  );
}

export default function TabCarousel({
  visible_tabs = tabs,
  active_tab,
  drag_x,
  dragging,
  blurring,
  show_dock = false,
  on_select_tab = null,
  on_step_tab = null,
  render_tab,
}) {
  const list =
    Array.isArray(visible_tabs) && visible_tabs.length > 0
      ? visible_tabs
      : tabs;

  const track_style = {
    transform: `translate3d(calc(${-active_tab * 100}% + ${drag_x}px), 0, 0)`,
  };

  const dock_visible = Boolean(show_dock && list.length > 1);

  return (
    <div className={`island_carousel_shell${dock_visible ? ' has_dock' : ''}`}>
      <div className={`island_viewport${blurring ? ' is_blurring' : ''}`}>
        <div
          className={`island_track${dragging ? ' is_dragging' : ''}`}
          style={track_style}
        >
          {list.map((tab, index) => {
            const content = render_tab ? render_tab(tab, index) : null;
            return (
              <section
                key={tab.id}
                className="island_slide"
                aria-label={tab.label}
              >
                {content ?? (
                  <DefaultSlide tab={tab} index={index} total={list.length} />
                )}
              </section>
            );
          })}
        </div>
      </div>

      {dock_visible && (
        <TabDock
          visible_tabs={list}
          active_tab={active_tab}
          on_select_tab={on_select_tab}
          on_step_tab={on_step_tab}
        />
      )}
    </div>
  );
}
