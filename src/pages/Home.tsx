import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { errorKey } from '../app/errors.ts';
import { sessionQuery } from '../app/queries.ts';

export function Home() {
  const { t } = useTranslation();
  const session = useQuery(sessionQuery);
  return (
    <>
      <h1>{t('home.title')}</h1>
      {session.isPending && <p role="status">{t('app.loading')}</p>}
      {session.isError && <p role="alert">{t(errorKey(session.error))}</p>}
      {session.isSuccess && <p>{t(session.data ? 'home.signedIn' : 'home.signedOut')}</p>}
    </>
  );
}
