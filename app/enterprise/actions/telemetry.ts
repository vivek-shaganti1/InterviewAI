'use server'

import { interviewRepository } from '@/lib/db/repositories'

export async function getSessionTelemetry(sessionId: string) {
  try {
    const telemetry = await interviewRepository.getTelemetry(sessionId);
    return { data: telemetry, error: null };
  } catch (err: any) {
    return { data: null, error: err.message || 'Failed to fetch telemetry' };
  }
}
