---
name: isaac-rtx-lidar-nonvisual
description: Isaac Sim 6.2 RTX lidar returns zero points unless materials carry omni:simready:nonvisual attributes; how to read points
metadata:
  node_type: memory
  type: reference
  modified: 2026-11-19T11:18:55.056Z
---

On the ictu machine (Isaac Sim 6.2, ~/isaacsim-env), RTX OmniLidar prims return GMO buffers with numElements = 0
unless every material in the scene has the non-visual semantics `omni:simready:nonvisual:base|coating|attributes`
(e.g. base = leaf_grass / dirt / concrete / steel). Annotator `IsaacExtractRTXSensorPointCloud` is not registered;
working path: `LidarSensor(Lidar(path), annotators=['generic-model-output'])` + `parse_generic_model_output_data`,
with `omni:sensor:Core:elementsCoordsType=CARTESIAN`, `outputFrameOfReference=WORLD` for world-frame points.
Custom scan patterns (e.g. Unitree L2) work as SOLID_STATE emitter-state arrays. Implemented in
tea_spraying/tea_spray/isaac/{l2_lidar.py,tea_stage.py}. See [[tea-spraying-project]].
