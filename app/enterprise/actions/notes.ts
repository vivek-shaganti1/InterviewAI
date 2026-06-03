'use server'

import { revalidatePath } from 'next/cache'
import { roomRepository } from '@/lib/db/repositories'
import { createClient } from '@/utils/supabase/server'
import { RecruiterNoteData } from '@/lib/db/interfaces/database.interface'

export async function getSessionNotes(sessionId: string) {
  try {
    const notes = await roomRepository.getNotesByCandidate(sessionId); // using sessionId as candidateId for now since in our mock they are tightly coupled
    return { data: notes, error: null };
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to fetch notes' };
  }
}

export async function addCandidateNote(formData: FormData) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return { error: 'Unauthorized' }
    }

    const candidateId = formData.get('candidateId') as string
    const content = formData.get('content') as string
    const type = (formData.get('type') as string) || 'general'
    const timestamp = formData.get('timestamp') ? parseInt(formData.get('timestamp') as string, 10) : null

    // Fetch user details for authorName
    const { data: userData } = await supabase.from('users').select('full_name').eq('id', user.id).single()
    const authorName = userData?.full_name || user.email?.split('@')[0] || 'Recruiter'
    const authorInitials = authorName.substring(0, 2).toUpperCase()

    const note = await roomRepository.addNote({
      candidateId,
      recruiterId: user.id,
      content,
      type,
      timestamp,
      authorName,
      authorInitials
    })

    revalidatePath(`/dashboard/replay/[sessionId]`, 'page')
    
    return { data: note, error: null }
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to add note' }
  }
}
