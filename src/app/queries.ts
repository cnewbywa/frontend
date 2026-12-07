import { fetchProfile, fetchSession, saveProfile } from '@cnewbywa/web-common';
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
