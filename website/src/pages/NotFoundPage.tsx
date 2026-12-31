import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/buttons/Button';

export function NotFoundPage() {
  return (
    <Section surface="light" className="pt-36 pb-28">
      <Container size="narrow" className="text-center">
        <p className="font-mono text-xs text-[var(--text-secondary)]">404</p>
        <h1 className="type-h2 mt-2">Page not found.</h1>
        <p className="type-lead mt-4">
          The route you requested does not exist.
        </p>
        <div className="mt-8 flex justify-center gap-4">
          <Button to="/">Back to Home</Button>
          <Button variant="secondary" to="/download">
            Download Ripple
          </Button>
        </div>
      </Container>
    </Section>
  );
}
