import { languages, pickLanguage, signInPath, signOut } from '@cnewbywa/web-common';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { errorKey } from './errors.ts';
import { rememberLanguage } from './i18n.ts';
import { profileQuery, sessionQuery, useSaveLanguage } from './queries.ts';

export function Layout() {
  const { t, i18n } = useTranslation();
  const session = useQuery(sessionQuery);
  const signedIn = Boolean(session.data);
  const profile = useQuery({ ...profileQuery, enabled: signedIn });
  const saveLanguage = useSaveLanguage();
  const logout = useMutation({
    mutationFn: signOut,
    // A full load drops everything the app holds about the person.
    onSuccess: (next) => window.location.assign(next),
  });
  const main = useRef<HTMLElement>(null);
  const path = useRouterState({ select: (state) => state.location.pathname });
  const shownPath = useRef(path);

  // The profile's language wins over the browser's once it is known.
  const profileLanguage = profile.data?.language;
  useEffect(() => {
    if (profileLanguage) {
      void i18n.changeLanguage(profileLanguage);
    }
  }, [profileLanguage, i18n]);

  const pageTitle = t(
    path === '/' ? 'home.title' : path === '/profile' ? 'profile.title' : 'error.notFound',
  );
  const appName = t('app.name');
  useEffect(() => {
    document.title = `${pageTitle} – ${appName}`;
  }, [pageTitle, appName]);

  // After moving to another page, keyboard and screen reader users start at its content.
  useEffect(() => {
    if (shownPath.current !== path) {
      shownPath.current = path;
      main.current?.focus();
    }
  }, [path]);

  function chooseLanguage(value: string) {
    const language = pickLanguage([value]);
    const apply = () => {
      rememberLanguage(language);
      void i18n.changeLanguage(language);
    };
    if (profile.data) {
      // The profile holds the choice, so the app changes only once it is saved.
      saveLanguage.mutate(language, { onSuccess: apply });
    } else {
      apply();
    }
  }

  return (
    <div className="layout">
      <a className="skip" href="#content">
        {t('app.skip')}
      </a>
      <header>
        <Link to="/" className="brand">
          {t('app.name')}
        </Link>
        {session.data ? (
          <div className="who">
            <span>{t('session.signedInAs', { username: session.data.username })}</span>
            <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>
              {t('session.signOut')}
            </button>
          </div>
        ) : (
          session.isSuccess && (
            <a className="button" href={signInPath}>
              {t('session.signIn')}
            </a>
          )
        )}
      </header>
      {logout.isError && (
        <p role="alert" className="error">
          {t('session.signOutFailed')}
        </p>
      )}
      <div className="columns">
        {signedIn && (
          <nav aria-label={t('nav.label')}>
            <ul>
              <li>
                <Link to="/">{t('nav.home')}</Link>
              </li>
              <li>
                <Link to="/profile">{t('nav.profile')}</Link>
              </li>
              <li>
                {/* The identity provider's own pages: password and second factors. */}
                <a href="/account-settings">{t('nav.account')}</a>
              </li>
            </ul>
          </nav>
        )}
        <main id="content" tabIndex={-1} ref={main}>
          <Outlet />
        </main>
      </div>
      <footer>
        <label>
          {t('footer.language')}{' '}
          <select
            value={saveLanguage.isPending ? saveLanguage.variables : i18n.language}
            onChange={(event) => chooseLanguage(event.target.value)}
          >
            {languages.map((language) => (
              <option key={language} value={language} lang={language}>
                {new Intl.DisplayNames([language], { type: 'language' }).of(language)}
              </option>
            ))}
          </select>
        </label>
        {saveLanguage.isError && (
          <p role="alert" className="error">
            {t(errorKey(saveLanguage.error))}
          </p>
        )}
      </footer>
    </div>
  );
}
