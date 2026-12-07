import {
  languages,
  profileUpdateSchema,
  type Profile,
  type ProfileUpdate,
} from '@cnewbywa/web-common';
import {
  startTransition,
  useActionState,
  useId,
  useState,
  type ChangeEvent,
  type SubmitEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { errorKey } from '../app/errors.ts';
import { useSaveProfile } from '../app/queries.ts';

type Field = keyof ProfileUpdate;
type Edits = Partial<Record<Field, string>>;
/** Fields that can say what is wrong with them. */
const checked = ['displayName', 'bio'] as const;
type Outcome = { saved: boolean; error?: string; invalid?: readonly string[] };

export function ProfileForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  const save = useSaveProfile();
  const zones = ['UTC', ...Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC')];
  const prefix = useId();
  const id = (field: Field) => `${prefix}-${field}`;

  // Only what the person has changed. Everything else follows the saved profile, so a change made
  // elsewhere (the language in the footer) neither gets lost nor discards what is being typed.
  const [edits, setEdits] = useState<Edits>({});
  const value = (field: Field) => edits[field] ?? profile[field] ?? '';
  const change = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value: typed } = event.target;
    setEdits((current) => ({ ...current, [name]: typed }));
  };

  const [outcome, send, pending] = useActionState(
    async (_previous: Outcome, sent: Edits): Promise<Outcome> => {
      const update = profileUpdateSchema.safeParse({
        displayName: sent.displayName ?? profile.displayName,
        bio: sent.bio ?? profile.bio,
        language: sent.language ?? profile.language,
        timeZone: sent.timeZone ?? profile.timeZone,
        visibility: sent.visibility ?? profile.visibility,
      });
      if (!update.success) {
        const invalid = update.error.issues.map((issue) => String(issue.path[0]));
        const first = checked.find((field) => invalid.includes(field));
        if (first) {
          document.getElementById(id(first))?.focus();
        }
        return { saved: false, error: 'error.invalid', invalid };
      }
      try {
        await save.mutateAsync(update.data);
        // Drop what is now saved; keep anything typed while it was on its way.
        setEdits((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([field, typed]) => sent[field as Field] !== typed),
          ),
        );
        return { saved: true };
      } catch (error) {
        return { saved: false, error: errorKey(error) };
      }
    },
    { saved: false },
  );

  // Not the form's "action": that would reset the form afterwards.
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending) {
      startTransition(() => send(edits));
    }
  }

  const problem = (field: (typeof checked)[number]) =>
    outcome.invalid?.includes(field)
      ? { 'aria-invalid': true, 'aria-describedby': `${id(field)}-error` }
      : {};
  const explanation = (field: (typeof checked)[number]) =>
    outcome.invalid?.includes(field) && (
      <p id={`${id(field)}-error`} className="error">
        {t(`profile.${field}Error`)}
      </p>
    );

  return (
    <form onSubmit={submit}>
      <label htmlFor={id('displayName')}>{t('profile.displayName')}</label>
      <input
        id={id('displayName')}
        name="displayName"
        required
        maxLength={50}
        autoComplete="nickname"
        value={value('displayName')}
        onChange={change}
        {...problem('displayName')}
      />
      {explanation('displayName')}
      <label htmlFor={id('bio')}>{t('profile.bio')}</label>
      <textarea
        id={id('bio')}
        name="bio"
        maxLength={280}
        rows={4}
        value={value('bio')}
        onChange={change}
        {...problem('bio')}
      />
      {explanation('bio')}
      <label htmlFor={id('language')}>{t('profile.language')}</label>
      <select id={id('language')} name="language" value={value('language')} onChange={change}>
        {languages.map((language) => (
          <option key={language} value={language} lang={language}>
            {new Intl.DisplayNames([language], { type: 'language' }).of(language)}
          </option>
        ))}
      </select>
      <label htmlFor={id('timeZone')}>{t('profile.timeZone')}</label>
      <select id={id('timeZone')} name="timeZone" value={value('timeZone')} onChange={change}>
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
              checked={value('visibility') === visibility}
              onChange={change}
            />
            {t(`profile.${visibility}`)}
          </label>
        ))}
      </fieldset>
      {/* Not "disabled": that would take the focus away from the button. */}
      <button type="submit" aria-disabled={pending}>
        {t(pending ? 'profile.saving' : 'profile.save')}
      </button>
      {outcome.error && (
        <p role="alert" className="error">
          {t(outcome.error)}
        </p>
      )}
      <p role="status" data-testid="save-status">
        {outcome.saved && !pending ? t('profile.saved') : ''}
      </p>
    </form>
  );
}
