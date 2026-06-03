# Telemetry Realism Report

## Objective
Shift the telemetry engine from linear mock arrays to organic, deterministic simulated human fluctuations to increase cinematic immersion.

## Execution
- Implemented a deterministic trigonometric jitter function (`jitter = sin(t*0.5)*3 + cos(t*1.2)*2 + sin(t*0.1)*5`) across the `Replay` and `Dashboard Live` routes.
- This creates realistic Brownian motion for both **Confidence** and **Focus** scores, simulating natural human shifting in a chair or micro-hesitations in speech.

## Results
The telemetry no longer feels robotic or static. The values now constantly drift within a +/- 10 point margin of the base orchestrated score, giving recruiters the feeling they are watching a truly live, breathing candidate.
