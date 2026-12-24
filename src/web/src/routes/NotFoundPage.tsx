import { Link, useLocation } from 'react-router-dom';
import { Logo } from '../components/Logo';

/**
 * An address nudgely does not have, for someone signed out. It says so, and
 * offers the two ways in, where every unknown address used to send a visitor
 * to sign in as if the page were behind it (23 December 2026). Signed in, an
 * unknown address still opens the dashboard.
 */
export function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <main className="page page-narrow" data-testid="not-found-page">
      <header className="auth-brand" data-testid="auth-brand">
        <Link className="auth-lockup auth-lockup-link" to="/" data-testid="auth-home-link">
          <Logo size={44} />
          <p className="auth-wordmark">nudgely</p>
        </Link>
        <p className="auth-tagline">Gentle nudges that keep you moving.</p>
      </header>

      <section className="card form" aria-labelledby="not-found-title">
        <h1 id="not-found-title" className="card-title">
          Page not found
        </h1>
        <p className="form-intro">
          There is nothing at{' '}
          <strong className="not-found-path" data-testid="not-found-path">
            {pathname}
          </strong>
          . The address may be mistyped, or the page may have moved.
        </p>
        <p className="not-found-actions">
          <Link className="button button-primary" to="/" data-testid="not-found-home-link">
            Go to the front page
          </Link>
          <Link className="button" to="/login" data-testid="not-found-login-link">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
