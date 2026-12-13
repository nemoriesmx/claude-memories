---
name: tea-spraying-project
description: "tea_spraying/ (2026-11-19): drone pesticide spraying of a real Tan Cuong tea hill in Isaac Sim with Unitree L2 and an ES-trained trajectory/speed policy; results and lessons"
metadata:
  node_type: memory
  type: project
  modified: 2026-11-19T15:32:15.302Z
---

Built 2026-11-19 at the user's request (Vietnamese): simulate drone spraying of a Thai Nguyen tea field in Isaac
Sim, train trajectory + flight speed so no spots are missed, use the Unitree 4D LiDAR. Folder `tea_spraying/`
(package `tea_spray`), same layout as the other "mo phong" projects.

Final Isaac result (gusty 3.2 m/s): default 4.62 % missed / 11.5 % under / 1014 s; trained (2.5 rows/pass + policy)
4.08 % / 10.7 % / 946 s. Fast model: 4.00 % -> 2.51 % missed. Open issue: one U-turn of the trained run grazes a
modelled tree crown (planner keeps a turn below its clearance); not fixed.

Lessons:
- 180 deg yaw flips at line ends saturate the attitude ASMC of asmc_track on a 42 kg hexa and make it spin; fly lines
  bidirectionally (heading = tangent mod 180 deg, rate limited).
- Gust-driven drift between adjacent passes is the main cause of interior under-dosing; denser passes help most.
- Disturbance-observer wind estimates are useless on curved lines; use a field weather station.
- Without a liquid-volume penalty ES just sprays more. Patch-level ES did not transfer to the whole mission;
  whole-mission fine-tuning + checkpoint selection on held-out winds did.
- Do not run CPU-heavy evaluation next to Isaac flights (3-4x slower).

**Why:** saves re-deriving these. **How to apply:** reuse tea_spray modules; see [[isaac-rtx-lidar-nonvisual]] and
[[shell-pkill-self-kill]].
