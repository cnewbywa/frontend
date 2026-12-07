import { languages, profileUpdateSchema, type Profile } from '@cnewbywa/web-common';
import { useActionState, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { errorKey } from '../app/errors.ts';
import { useSaveProfile } from '../app/queries.ts';

type Outcome = { saved: boolean; error?: string; values?: Record<string, string> };

export function ProfileForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const save = useSaveProfile();
  const zones = ['UTC', ...Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC')];
  const ids = { name: useId(), bio: useId(), language: useId(), zone: useId() };

  const [outcome, submit, pending] = useActionState(
    async (_previous: Outcome, form: FormData): Promise<Outcome> => {
      const values = Object.fromEntries(form) as Record<string, string>;
      const update = profileUpdateSchema.safeParse(values);
      if (!update.success) {
        return { saved: false, error: 'error.invalid', values };
      }
      try {
        await save.mutateAsync(update.data);
        return { saved: true };
      } catch (error) {
        // Keep what was typed: a form is reset after its action.
        return { saved: false, error: errorKey(error), values };
      }
    },
    { saved: false },
  );
  const value = (name: 'displayName' | 'bio' | 'language' | 'timeZone' | 'visibility') =>
    outcome.values?.[name] ?? profile[name] ?? '';

  return (
    // Reset to the newest values after each save.
    <form action={submit} key={profile.updatedAt}>
      <label htmlFor={ids.name}>{t('profile.displayName')}</label>
      <input
        id={ids.name}
        name="displayName"
        required
        maxLength={50}
        autoComplete="nickname"
        defaultValue={value('displayName')}
      />
      <label htmlFor={ids.bio}>{t('profile.bio')}</label>
      <textarea id={ids.bio} name="bio" maxLength={280} rows={4} defaultValue={value('bio')} />
      <label htmlFor={ids.language}>{t('profile.language')}</label>
      <select id={ids.language} name="language" defaultValue={value('language')}>
        {languages.map((language) => (
          <option key={language} value={language} lang={language}>
            {new Intl.DisplayNames([language], { type: 'language' }).of(language)}
          </option>
        ))}
      </select>
      <label htmlFor={ids.zone}>{t('profile.timeZone')}</label>
      <select id={ids.zone} name="timeZone" defaultValue={value('timeZone')}>
        {(zones.includes(profile.timeZone) ? zones : [profile.timeZone, ...zones]).map((zone) => (
          <option key={zone} value={zone}>
            {zone}
          </option>
        ))}
      </select>
      <fieldset>
        <legend>{t('profile.visibility')}</legend>
        {(['public', 'private'] as const).map((visibility) => (
          <label key={visibility} className="choice">
            <input
              type="radio"
              name="visibility"
              value={visibility}
              defaultChecked={value('visibility') === visibility}
            />
            {t(`profile.${visibility}`)}
          </label>
        ))}
      </fieldset>
      <button type="submit" disabled={pending}>
        {t(pending ? 'profile.saving' : 'profile.save')}
      </button>
      {outcome.error && (
        <p role="alert" className="error">
          {t(outcome.error)}
        </p>
      )}
      <p role="status">{outcome.saved && !pending ? t('profile.saved') : ''}</p>
    </form>
  );
}
