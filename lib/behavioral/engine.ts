import type { BehavioralTelemetry } from "./types";

export class BehavioralEngine {
  private tabSwitches = 0;
  private timeLookingAway = 0; // ms
  private lastBlinkTime = 0;
  private blinkCount = 0;
  private sessionStartTime = Date.now();
  
  constructor() {
    if (typeof window !== "undefined") {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          this.tabSwitches++;
        }
      });
    }
  }

  // Called periodically by the webcam component with FaceMesh data
  // faceLandmarks is the array of 468 3D points from MediaPipe
  public processFaceLandmarks(faceLandmarks: any[]): void {
    if (!faceLandmarks || faceLandmarks.length === 0) {
      // No face detected -> looking away
      this.timeLookingAway += 100; // assuming called every 100ms
      return;
    }

    // Rough approximation for head pose
    // Nose tip = 1, Left Eye = 33, Right Eye = 263
    const nose = faceLandmarks[1];
    const leftEye = faceLandmarks[33];
    const rightEye = faceLandmarks[263];

    // If nose is too far left or right relative to eyes, they are looking away
    const midPointX = (leftEye.x + rightEye.x) / 2;
    const yaw = nose.x - midPointX;

    if (Math.abs(yaw) > 0.05) { // threshold
      this.timeLookingAway += 100;
    }

    // Rough blink detection (distance between top and bottom eyelid)
    // Left eye top = 159, bottom = 145
    const eyeTop = faceLandmarks[159];
    const eyeBottom = faceLandmarks[145];
    const eyeOpenness = Math.abs(eyeTop.y - eyeBottom.y);
    
    if (eyeOpenness < 0.01) { // threshold for closed eye
      const now = Date.now();
      if (now - this.lastBlinkTime > 300) { // debounce
        this.blinkCount++;
        this.lastBlinkTime = now;
      }
    }
  }

  public getTelemetry(): BehavioralTelemetry {
    const elapsedMinutes = (Date.now() - this.sessionStartTime) / 60000;
    const blinkRate = elapsedMinutes > 0 ? this.blinkCount / elapsedMinutes : 0;
    const lookingAwaySeconds = this.timeLookingAway / 1000;
    
    // Calculate stress: High blink rate or lots of tab switches
    let stress = 10;
    if (blinkRate > 30) stress += 40;
    if (this.tabSwitches > 2) stress += 30;

    // Calculate cheating risk: Lots of tab switches or looking away
    let cheating = 5;
    if (this.tabSwitches > 0) cheating += (this.tabSwitches * 20);
    if (lookingAwaySeconds > 10) cheating += (lookingAwaySeconds * 2); // 2% per second

    // Calculate focus
    const focus = 100 - (lookingAwaySeconds * 5) - (this.tabSwitches * 10);
    
    // Calculate confidence: Inverse of stress
    const confidence = 100 - (stress * 0.8);

    return {
      focus_score: Math.max(0, Math.min(100, focus)),
      cheating_risk: Math.max(0, Math.min(100, cheating)),
      stress_level: Math.max(0, Math.min(100, stress)),
      attention_quality: Math.max(0, Math.min(100, focus)),
      confidence_score: Math.max(0, Math.min(100, confidence)),
      metrics: {
        blink_rate: Math.round(blinkRate),
        head_pose_yaw: 0, // Mocked for simplicity
        head_pose_pitch: 0,
        tab_switches: this.tabSwitches,
        time_looking_away: Math.round(lookingAwaySeconds)
      }
    };
  }
}
