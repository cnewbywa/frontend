import {
  fetchProfile,
  fetchSession,
  profileUpdateSchema,
  saveProfile,
  type Language,
} from '@cnewbywa/web-common';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';

export const sessionQuery = queryOptions({ queryKey: ['session'], queryFn: fetchSession });

export const profileQuery = queryOptions({ queryKey: ['profile'], queryFn: fetchProfile });

export function useSaveProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveProfile,
    onSuccess: (profile) => client.setQueryData(profileQuery.queryKey, profile),
  });
}

/** Changes only the language: the rest is read anew, so that a newer change is not undone. */
export function useSaveLanguage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (language: Language) => {
      const latest = profileUpdateSchema.parse(await fetchProfile());
      return saveProfile({ ...latest, language });
    },
    onSuccess: (profile) => client.setQueryData(profileQuery.queryKey, profile),
  });
}
