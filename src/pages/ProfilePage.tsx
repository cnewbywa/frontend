import { signInPath } from '@cnewbywa/web-common';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { errorKey } from '../app/errors.ts';
import { profileQuery, sessionQuery } from '../app/queries.ts';
import { ProfileForm } from './ProfileForm.tsx';

export function ProfilePage() {
  const { t, i18n } = useTranslation();
  const session = useQuery(sessionQuery);
  const profile = useQuery({ ...profileQuery, enabled: Boolean(session.data) });
  const failure = session.error ?? profile.error;

  function content() {
    if (failure) {
      return <p role="alert">{t(errorKey(failure))}</p>;
    }
    if (session.data === null) {
      return (
        <p>
          {t('profile.signInFirst')} <a href={signInPath}>{t('session.signIn')}</a>
        </p>
      );
    }
    if (!profile.data) {
      return <p role="status">{t('app.loading')}</p>;
    }
    const since = new Intl.DateTimeFormat(i18n.language, {
      dateStyle: 'long',
      timeZone: profile.data.timeZone,
    }).format(new Date(profile.data.createdAt));
    return (
      <>
        <p>
          {t('profile.handle')}: <strong>@{profile.data.handle}</strong>
        </p>
        <p>{t('profile.memberSince', { date: since })}</p>
        <ProfileForm profile={profile.data} />
      </>
    );
  }

  return (
    <>
      <h1>{t('profile.title')}</h1>
      {content()}
    </>
  );
}
