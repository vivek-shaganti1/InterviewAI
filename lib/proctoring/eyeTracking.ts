export interface EyeTrackingTelemetryFrame {
  eyeContactPct?: number; // 0 to 100
  eyeContact?: "HIGH" | "MEDIUM" | "LOW"; // legacy string fallback
  focusPct?: number; // 0 to 100
  gazeDeviation?: number; // 0 to 1 (0 = centered, 1 = looking away completely)
  lookingAwayDuration?: number; // total accumulated seconds of looking away in frame interval
}

export interface EyeTrackingResult {
  attentionScore: number;
  focusScore: number;
  eyeContactScore: number;
}

export class EyeTrackingEngine {
  /**
   * Processes MediaPipe gaze telemetry frames to calculate attention, focus, and eye contact scores.
   */
  static analyzeTelemetry(frames: EyeTrackingTelemetryFrame[]): EyeTrackingResult {
    if (!frames || frames.length === 0) {
      return {
        attentionScore: 100,
        focusScore: 100,
        eyeContactScore: 100
      };
    }

    let totalEyeContact = 0;
    let totalFocus = 0;
    let totalGazeDeviation = 0;
    let totalLookingAwayDuration = 0;

    for (const frame of frames) {
      // 1. Resolve Eye Contact Pct
      let eyeContactVal = 100;
      if (frame.eyeContactPct !== undefined) {
        eyeContactVal = frame.eyeContactPct;
      } else if (frame.eyeContact !== undefined) {
        eyeContactVal = frame.eyeContact === "HIGH" ? 95 : frame.eyeContact === "MEDIUM" ? 70 : 35;
      }
      totalEyeContact += eyeContactVal;

      // 2. Resolve Focus Pct
      let focusVal = 100;
      if (frame.focusPct !== undefined) {
        focusVal = frame.focusPct;
      } else if (frame.gazeDeviation !== undefined) {
        // compute focus from gaze deviation
        focusVal = Math.max(0, 100 - (frame.gazeDeviation * 100));
      }
      totalFocus += focusVal;

      // 3. Gaze Deviation
      totalGazeDeviation += frame.gazeDeviation ?? 0;

      // 4. Looking Away Duration
      totalLookingAwayDuration += frame.lookingAwayDuration ?? 0;
    }

    const count = frames.length;
    const avgEyeContact = Math.round(totalEyeContact / count);
    const avgFocusRaw = Math.round(totalFocus / count);

    // Apply penalty to focus score based on looking away duration (e.g. -5 points per second of looking away)
    const lookingAwayPenalty = Math.min(40, Math.round(totalLookingAwayDuration * 3));
    const focusScore = Math.max(0, avgFocusRaw - lookingAwayPenalty);

    const eyeContactScore = Math.max(0, avgEyeContact);

    // Attention Score is the weighted combination of eye contact and focus, adjusted by gaze deviation
    const avgGazeDeviation = totalGazeDeviation / count;
    const gazePenalty = Math.round(avgGazeDeviation * 20);
    const attentionScore = Math.max(0, Math.round((eyeContactScore * 0.4 + focusScore * 0.6) - gazePenalty));

    return {
      attentionScore,
      focusScore,
      eyeContactScore
    };
  }
}
