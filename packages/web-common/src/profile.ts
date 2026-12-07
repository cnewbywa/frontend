import { z } from 'zod';
import { api } from './api.ts';
import { languages } from './languages.ts';
import './zod.ts';

// Written by hand until account-service has an OpenAPI description in the contracts repository.
// The limits are the service's own.
export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(50),
  bio: z.string().max(280).nullish(),
  language: z.enum(languages),
  timeZone: z.string().min(1).max(64),
  visibility: z.enum(['public', 'private']),
});

export const profileSchema = profileUpdateSchema.extend({
  id: z.string(),
  handle: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
export type Profile = z.infer<typeof profileSchema>;

const path = '/api/accounts/me';

export async function fetchProfile(): Promise<Profile> {
  return profileSchema.parse(await (await api(path)).json());
}

export async function saveProfile(update: ProfileUpdate): Promise<Profile> {
  return profileSchema.parse(await (await api(path, { method: 'PUT', body: update })).json());
}
