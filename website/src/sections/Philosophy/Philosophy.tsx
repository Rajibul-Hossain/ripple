import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

const PRINCIPLES = [
  {
    title: 'Simplicity',
    body: 'Every control earns its pixels. Nothing competes for attention when you are focused.',
  },
  {
    title: 'Contextual interaction',
    body: 'The right tool surfaces when you need it—media while listening, shelf while dragging.',
  },
  {
    title: 'Accessibility',
    body: 'Keyboard shortcuts, readable contrast, and predictable focus behavior across panels.',
  },
  {
    title: 'Fluidity',
    body: 'Transitions follow natural motion curves without sluggish delays or visual noise.',
  },
  {
    title: 'Practical usefulness',
    body: 'Built around daily Windows workflows rather than decorative widgets.',
  },
];

export function Philosophy() {
  return (
    <Section surface="light">
      <Container size="wide">
        <div className="max-w-2xl">
          <h2 className="type-h2">Every interaction should feel natural.</h2>
        </div>

        <div className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {PRINCIPLES.map((item) => (
            <div
              key={item.title}
              className="border-t border-[var(--border-subtle)] pt-5"
            >
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
}
