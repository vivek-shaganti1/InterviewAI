'use server';

import { revalidatePath } from 'next/cache';
import {
  getOrCreateProfile,
  getViewer,
  renameProfile,
  setProfileVisibility,
} from '@/lib/network/data';

// Every action re-derives the user from the server-verified session; nothing
// identifying comes from the form, so one user can never change another's profile.

function revalidateNetwork(usernames: string[]) {
  revalidatePath('/network/dashboard');
  revalidatePath('/network/leaderboard');
  for (const u of usernames) revalidatePath(`/u/${u}`);
}

export async function updateVisibility(formData: FormData): Promise<void> {
  const viewer = await getViewer();
  if (!viewer || !viewer.emailConfirmed) return;
  const profile = await getOrCreateProfile(viewer);
  if (!profile) return;

  const makePublic = formData.get('public') === 'true';
  await setProfileVisibility(profile.id, makePublic);
  revalidateNetwork([profile.username]);
}

export type RenameState = { error?: string; success?: string } | null;

export async function updateUsername(_prev: RenameState, formData: FormData): Promise<RenameState> {
  const viewer = await getViewer();
  if (!viewer || !viewer.emailConfirmed) return { error: 'Please sign in again.' };
  const profile = await getOrCreateProfile(viewer);
  if (!profile) return { error: 'Your profile is not set up yet.' };

  const requested = String(formData.get('username') ?? '');
  if (requested.trim().toLowerCase() === profile.username) return { success: 'That is already your username.' };

  const result = await renameProfile(profile.id, requested);
  if (!result.ok) return { error: result.error };
  revalidateNetwork([profile.username, result.username]);
  return { success: `Username changed to ${result.username}.` };
}
