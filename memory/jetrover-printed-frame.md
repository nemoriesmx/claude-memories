---
name: jetrover-printed-frame
description: "jetrover_printed_frame/ — 3D-printed replacement chassis for Hiwonder JetRover (user chose concept 1 \"bionic truss\", two tiers); key decisions and checks"
metadata:
  node_type: memory
  type: project
  modified: 2026-11-21T02:33:56.891Z
---

User is replacing the Hiwonder JetRover aluminium frame with a 3D-printed one (Bambu H2S, 340×320 bed). Chose concept 1 (white bone-like truss) with two tiers; work lives in `jetrover_printed_frame/` (build_bionic2.py in Blender 4.5, collide.py, stability.py, suction_eval.py). Final STLs for checking: `jetrover_printed_frame/STL_kiem_tra/` (as of 2026-11-20, not committed to git).

Decisions: wheelbase 195→240 mm (wheels x=±120) to stop forward tipping; battery low, centre x≈-28; lidar and arm base kept at vendor heights (118 / 192 mm) so MoveIt is unchanged; new rest pose (0,-96,116,118) deg because old one hits tier 2. Payload is limited by the HTD-35H shoulder servo (~0.15–0.4 kg), not tipping (~1.1 kg).

v3 (2026-11-21, current direction, gripper kept): build_v3.py → out_v3/, STL_v3/. Lidar lowered onto a shelf on a low tier-1 nose (scan plane 114.5 mm; can't go lower centred because of front motors/caps ≤70 mm and wheel tops 96.7). Two side trays between the wheels (x -36..64, floor z 50) — tray length limited by joint1 ±119.7°. tray_eval.py checks tray grasps (24/24 each), pallet placing, lidar FOV. Vendor fingertips are at gripper_link z≈111 (URDF TCP 75 is mid-finger) — use z 101 as grasp point.

Future option: suction cup instead of gripper — parts 08_dau_giac_hut (wrist adapter, 4×M2 on Ø14 horn) and 09_gia_bom (pump bracket under deck 1); notes in README_giac_hut.vi.md. Build with `EE=suction`.

**Why:** user iterates on these designs across sessions and asks for collision checks ("test va chạm") every time.
**How to apply:** rebuild with the scripts rather than starting over; re-run static clash + arm sweep after any geometry change. Artifact pages can't serve .stl (convert to JSON for viewers); SendUserFile doesn't work in this bridge session. See [[shell-pkill-self-kill]].
