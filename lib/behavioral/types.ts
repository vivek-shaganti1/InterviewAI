export interface BehavioralTelemetry {
  focus_score: number; // 0-100
  cheating_risk: number; // 0-100
  stress_level: number; // 0-100
  attention_quality: number; // 0-100
  confidence_score: number; // 0-100
  metrics: {
    blink_rate: number; // blinks per minute
    head_pose_yaw: number; // rotation left/right
    head_pose_pitch: number; // rotation up/down
    tab_switches: number;
    time_looking_away: number; // seconds
  };
}
