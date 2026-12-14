import { tabs } from '../../shared/constants.js';

function DefaultSlide({ tab, index }) {
  return (
    <div className="tab_placeholder">
      <span className="tab_placeholder_index">
        Tab {index + 1} / {tabs.length}
      </span>
      <span className="tab_placeholder_title">{tab.label}</span>
      <span className="tab_placeholder_hint">
        Drag or press Left / Right to swipe
      </span>
    </div>
  );
}

export default function TabCarousel({
  active_tab,
  drag_x,
  dragging,
  blurring,
  render_tab,
}) {
  const track_style = {
    transform: `translate3d(calc(${-active_tab * 100}% + ${drag_x}px), 0, 0)`,
  };

  return (
    <div className={`island_viewport${blurring ? ' is_blurring' : ''}`}>
      <div
        className={`island_track${dragging ? ' is_dragging' : ''}`}
        style={track_style}
      >
        {tabs.map((tab, index) => {
          const content = render_tab ? render_tab(tab, index) : null;
          return (
            <section
              key={tab.id}
              className="island_slide"
              aria-label={tab.label}
            >
              {content ?? <DefaultSlide tab={tab} index={index} />}
            </section>
          );
        })}
      </div>
    </div>
  );
}
