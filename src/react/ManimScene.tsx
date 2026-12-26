"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play, RotateCcw } from "lucide-react";
import { DEG } from "../core/constants";
import { clamp } from "../core/math";
import type { Renderable } from "../core/mobject";
import { Scene } from "../core/scene";
import {
  MANIM_PRESETS,
  type ManimParamSpec,
  type ManimPointerTarget,
  type ManimPresetDefinition,
} from "../presets";

export type ManimPlaybackMode = "loop" | "stages";

export interface ManimSceneProps {
  /** Built-in preset ID (e.g. "qkv-projection", "scaled-dot-product", "self-attention") */
  scene?: string;
  /** Custom scene builder function for bespoke MDX animations */
  setup?: (params: Record<string, number>) => Scene;
  /**
   * Interaction mode:
   * - `"loop"` (default): Continuous ambient looping animation with no progress/timeline bar.
   * - `"stages"`: Click-through stage stepper (with optional value sliders) and no timeline scrubber bar.
   */
  mode?: ManimPlaybackMode;
  /** Optional title displayed in the header bar */
  title?: string;
  /** Optional caption displayed below the stage */
  caption?: string;
  /** Custom interactive value definitions (shown automatically in `"stages"` mode unless `showParams={false}`) */
  params?: ManimParamSpec[];
  /** Optional direct in-canvas pointer drag target */
  pointerTarget?: ManimPointerTarget;
  /** Fixed parameter overrides */
  paramValues?: Record<string, number>;
  /** Seconds to hold the completed final frame before looping in `"loop"` mode */
  loopHold?: number;
  /** Override whether value controls appear (defaults to `true` in `"stages"` mode when params exist, `false` in `"loop"` mode) */
  showParams?: boolean;
  /** Visual theme: "3b1b" (classic dark slate) or "concepts" (uses site surface tokens) */
  theme?: "3b1b" | "concepts";
  /** Aspect ratio width/height (default 16/9) */
  aspectRatio?: number;
  /** Additional CSS class */
  className?: string;
}

export function ManimScene({
  scene: presetId,
  setup,
  mode = "loop",
  title,
  caption,
  params: customParams,
  pointerTarget: customPointerTarget,
  paramValues: externalParamValues,
  loopHold,
  showParams,
  theme = "3b1b",
  aspectRatio = 16 / 9,
  className = "",
}: ManimSceneProps) {
  const preset: ManimPresetDefinition | undefined = presetId
    ? MANIM_PRESETS[presetId]
    : undefined;

  const effectiveLoopHold = loopHold ?? preset?.loopHold ?? 1.6;
  const pointerTarget = customPointerTarget ?? preset?.pointerTarget;

  const paramSpecs = useMemo(
    () => customParams ?? preset?.params ?? [],
    [customParams, preset],
  );

  const [internalParamValues, setInternalParamValues] = useState<
    Record<string, number>
  >(() => {
    const initial: Record<string, number> = {};
    for (const p of paramSpecs) initial[p.key] = p.defaultValue;
    return initial;
  });

  const resolvedParams = useMemo(
    () =>
      externalParamValues
        ? { ...internalParamValues, ...externalParamValues }
        : internalParamValues,
    [internalParamValues, externalParamValues],
  );

  const cardRef = useRef<HTMLElement | null>(null);
  const [inViewport, setInViewport] = useState(true);
  const [isManualSteering, setIsManualSteering] = useState(false);

  const builtScene = useMemo(() => {
    if (setup) return setup(resolvedParams);
    if (preset) return preset.build(resolvedParams);
    return new Scene();
  }, [setup, preset, resolvedParams]);

  const totalDuration = builtScene.getTotalDuration();
  const stages = useMemo(() => builtScene.getStages(), [builtScene]);
  const is3D = builtScene.camera.is3D || Boolean(preset?.is3D);

  // Stage mode starts on Stage 0's resting keyframe; loop mode SSRs the completed frame and loops on client mount.
  const [stageIndex, setStageIndex] = useState(0);
  const [time, setTime] = useState(() =>
    mode === "stages" ? (stages[0]?.endTime ?? totalDuration) : totalDuration,
  );
  const [stageTransition, setStageTransition] = useState<{
    from: number;
    to: number;
  } | null>(null);

  // Pause off-screen loops automatically via IntersectionObserver
  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInViewport(entry.isIntersecting);
      },
      { rootMargin: "120px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Continuous ambient loop in `mode === "loop"` (pauses cleanly while user is manually steering a vector in-box)
  const didStartLoopRef = useRef(false);
  const loopCursorRef = useRef(0);

  useEffect(() => {
    if (mode !== "loop") return;
    if (!didStartLoopRef.current) {
      didStartLoopRef.current = true;
      loopCursorRef.current = 0;
      setTime(0);
    }
    if (!inViewport || isManualSteering) return;

    let rafId = 0;
    let lastTs = performance.now();
    const cycleSpan = totalDuration + Math.max(0, effectiveLoopHold);

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      const next = loopCursorRef.current + dt;
      if (next >= cycleSpan) {
        loopCursorRef.current = 0;
        setTime(0);
      } else {
        loopCursorRef.current = next;
        setTime(Math.min(totalDuration, next));
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inViewport, isManualSteering, totalDuration, effectiveLoopHold]);

  // Smooth stage-to-stage animation in `mode === "stages"`
  useEffect(() => {
    if (mode !== "stages" || !stageTransition) return;
    let rafId = 0;
    let lastTs = performance.now();
    let cursor = stageTransition.from;
    setTime(cursor);

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000);
      lastTs = now;
      cursor += dt;
      if (cursor >= stageTransition.to) {
        setTime(stageTransition.to);
        setStageTransition(null);
        return;
      }
      setTime(cursor);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, stageTransition]);

  // Keep stage resting time synced when parameters change while parked on a stage
  useEffect(() => {
    if (mode === "stages" && !stageTransition) {
      const clampedIdx = Math.min(stageIndex, stages.length - 1);
      const targetEnd = stages[clampedIdx]?.endTime ?? totalDuration;
      setTime(targetEnd);
    }
  }, [mode, stages, stageIndex, stageTransition, totalDuration]);

  const goToStage = useCallback(
    (nextIdx: number) => {
      if (stages.length === 0) return;
      const clamped = Math.max(0, Math.min(stages.length - 1, nextIdx));
      const targetStage = stages[clamped];
      setStageIndex(clamped);
      setStageTransition({
        from: targetStage.startTime,
        to: targetStage.endTime,
      });
    },
    [stages],
  );

  // Interactive 3D camera orbit & 2D vector pointer steering
  const [orbitDelta, setOrbitDelta] = useState<{
    phiOffset: number;
    thetaOffset: number;
    zoomScale: number;
  }>({ phiOffset: 0, thetaOffset: 0, zoomScale: 1 });
  const dragRef = useRef<
    | {
        kind: "3d";
        active: boolean;
        x: number;
        y: number;
        phi0: number;
        theta0: number;
      }
    | {
        kind: "target";
        active: boolean;
      }
    | null
  >(null);

  const frame = useMemo(() => {
    const baseFrame = builtScene.evaluateAt(time);
    if (
      !is3D ||
      (orbitDelta.phiOffset === 0 &&
        orbitDelta.thetaOffset === 0 &&
        orbitDelta.zoomScale === 1)
    ) {
      return baseFrame;
    }
    return builtScene.evaluateAt(time, {
      phi: Math.max(
        0.05,
        Math.min(Math.PI - 0.05, baseFrame.camera.phi + orbitDelta.phiOffset),
      ),
      theta: baseFrame.camera.theta + orbitDelta.thetaOffset,
      zoom: Math.max(
        0.4,
        Math.min(2.5, baseFrame.camera.zoom * orbitDelta.zoomScale),
      ),
    });
  }, [builtScene, time, is3D, orbitDelta]);

  const pointerToWorld2D = useCallback(
    (svg: SVGSVGElement, clientX: number, clientY: number): [number, number] => {
      const rect = svg.getBoundingClientRect();
      const cam = frame.camera;
      const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * cam.viewWidth;
      const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * cam.viewHeight;
      const ppu = (cam.viewHeight / cam.frameHeight) * cam.zoom;
      const wx = (sx - cam.viewWidth / 2) / ppu + cam.center[0];
      const wy = (cam.viewHeight / 2 - sy) / ppu + cam.center[1];
      return [wx, wy];
    },
    [frame.camera],
  );

  const updatePointerTargetFromWorld = useCallback(
    (wx: number, wy: number) => {
      if (!pointerTarget) return;
      const dx = wx - pointerTarget.origin[0];
      const dy = wy - pointerTarget.origin[1];
      const angleDeg = Math.round((Math.atan2(dy, dx) / DEG) * 10) / 10;
      const dist = Math.hypot(dx, dy);

      setInternalParamValues((prev) => {
        const next: Record<string, number> = {
          ...prev,
          [pointerTarget.angleParamKey]: angleDeg,
        };
        if (pointerTarget.magnitudeParamKey) {
          next[pointerTarget.magnitudeParamKey] =
            Math.round(
              clamp(
                dist,
                pointerTarget.minMagnitude ?? 0.3,
                pointerTarget.maxMagnitude ?? 1.15,
              ) * 100,
            ) / 100;
        }
        return next;
      });
    },
    [pointerTarget],
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointerTarget) {
      const [wx, wy] = pointerToWorld2D(e.currentTarget, e.clientX, e.clientY);
      const dist = Math.hypot(
        wx - pointerTarget.origin[0],
        wy - pointerTarget.origin[1],
      );
      if (dist <= pointerTarget.radius) {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = { kind: "target", active: true };
        setIsManualSteering(true);
        loopCursorRef.current = 0;
        setTime(0);
        updatePointerTargetFromWorld(wx, wy);
        return;
      }
    }

    if (!is3D) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: "3d",
      active: true,
      x: e.clientX,
      y: e.clientY,
      phi0: orbitDelta.phiOffset,
      theta0: orbitDelta.thetaOffset,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag?.active) return;

    if (drag.kind === "target" && pointerTarget) {
      const [wx, wy] = pointerToWorld2D(e.currentTarget, e.clientX, e.clientY);
      updatePointerTargetFromWorld(wx, wy);
      return;
    }

    if (drag.kind === "3d") {
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      setOrbitDelta((prev) => ({
        ...prev,
        thetaOffset: drag.theta0 - dx * 0.008,
        phiOffset: drag.phi0 + dy * 0.008,
      }));
    }
  };

  const handlePointerUp = () => {
    if (dragRef.current) dragRef.current.active = false;
  };

  const handleResumeLoop = useCallback(() => {
    loopCursorRef.current = 0;
    setTime(0);
    setIsManualSteering(false);
  }, []);

  const displayTitle = title ?? preset?.title;
  const displayCaption = caption ?? preset?.caption;
  const shouldShowParams =
    (showParams ?? mode === "stages") && paramSpecs.length > 0;
  const currentStage = stages[Math.min(stageIndex, stages.length - 1)];
  const headerHint = pointerTarget?.hint ?? (is3D ? "Drag to orbit 3D" : undefined);

  return (
    <figure
      ref={cardRef}
      className={`concepts-manim-card concepts-manim-theme-${theme} ${className}`.trim()}
      data-manim-mode={mode}
      data-manim-3d={is3D ? "true" : "false"}
    >
      {(displayTitle ||
        headerHint ||
        isManualSteering ||
        (mode === "stages" && currentStage)) && (
        <div className="concepts-manim-header">
          <div className="concepts-manim-title-group">
            {displayTitle && (
              <span className="concepts-manim-title">{displayTitle}</span>
            )}
            {mode === "stages" && currentStage && (
              <span className="concepts-manim-step-pill">
                Stage {currentStage.index + 1} of {stages.length}
              </span>
            )}
          </div>
          <div className="concepts-manim-header-actions">
            {isManualSteering ? (
              <button
                type="button"
                className="concepts-manim-resume-btn"
                onClick={handleResumeLoop}
              >
                <Play size={12} />
                <span>Resume orbit</span>
              </button>
            ) : (
              headerHint && (
                <span className="concepts-manim-hint">{headerHint}</span>
              )
            )}
          </div>
        </div>
      )}

      <div
        className="concepts-manim-stage"
        style={{ aspectRatio: String(aspectRatio) }}
      >
        <svg
          viewBox={`0 0 ${frame.camera.viewWidth} ${frame.camera.viewHeight}`}
          className={`concepts-manim-svg ${is3D ? "concepts-manim-svg-3d" : ""} ${
            pointerTarget ? "concepts-manim-svg-interactive" : ""
          }`.trim()}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {frame.renderables.map((item, idx) => renderItem(item, idx))}
        </svg>
      </div>

      {mode === "stages" && stages.length > 0 && (
        <div className="concepts-manim-stages-bar">
          <button
            type="button"
            className="concepts-manim-nav-btn"
            disabled={stageIndex <= 0}
            onClick={() => goToStage(stageIndex - 1)}
            aria-label="Previous stage"
          >
            <ChevronLeft size={15} />
            <span>Prev</span>
          </button>

          <div
            className="concepts-manim-stage-pills"
            role="tablist"
            aria-label="Animation stages"
          >
            {stages.map((s) => {
              const active = s.index === stageIndex;
              return (
                <button
                  key={`${s.label}-${s.index}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`concepts-manim-stage-pill ${
                    active ? "concepts-manim-stage-pill-active" : ""
                  }`}
                  onClick={() => goToStage(s.index)}
                >
                  <span className="concepts-manim-stage-num">{s.index + 1}</span>
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>

          <div className="concepts-manim-stage-nav-right">
            <button
              type="button"
              className="concepts-manim-icon-btn"
              onClick={() => goToStage(stageIndex)}
              aria-label="Replay current stage"
              title="Replay stage"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              className="concepts-manim-nav-btn"
              disabled={stageIndex >= stages.length - 1}
              onClick={() => goToStage(stageIndex + 1)}
              aria-label="Next stage"
            >
              <span>Next</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {shouldShowParams && (
        <div className="concepts-manim-params">
          {paramSpecs.map((spec) => {
            const val = resolvedParams[spec.key] ?? spec.defaultValue;
            return (
              <label key={spec.key} className="concepts-manim-param">
                <span className="concepts-manim-param-label">
                  {spec.label}
                  <strong>
                    {Number.isInteger(spec.step) ? val : val.toFixed(2)}
                    {spec.unit ?? ""}
                  </strong>
                </span>
                <input
                  type="range"
                  min={spec.min}
                  max={spec.max}
                  step={spec.step}
                  value={val}
                  onChange={(e) => {
                    const nextVal = parseFloat(e.target.value);
                    setInternalParamValues((prev) => ({
                      ...prev,
                      [spec.key]: nextVal,
                    }));
                  }}
                />
              </label>
            );
          })}
        </div>
      )}

      {displayCaption && (
        <figcaption className="concepts-manim-caption">
          {displayCaption}
        </figcaption>
      )}
    </figure>
  );
}

function renderItem(item: Renderable, index: number): React.ReactNode {
  const key = `${item.id}_${index}`;
  if (item.kind === "path") {
    return (
      <path
        key={key}
        d={item.d}
        stroke={item.stroke}
        strokeWidth={Number(item.strokeWidth.toFixed(3))}
        strokeOpacity={Number(item.strokeOpacity.toFixed(4))}
        fill={item.fill}
        fillOpacity={Number(item.fillOpacity.toFixed(4))}
        strokeDasharray={item.strokeDasharray}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={Number(item.opacity.toFixed(4))}
      />
    );
  }
  if (item.kind === "text") {
    return (
      <text
        key={key}
        x={Number(item.x.toFixed(2))}
        y={Number(item.y.toFixed(2))}
        fill={item.color}
        fontSize={Number(item.fontSize.toFixed(2))}
        fontFamily={item.fontFamily}
        fontWeight={item.fontWeight}
        textAnchor={item.textAnchor}
        dominantBaseline="central"
        opacity={Number(item.opacity.toFixed(3))}
      >
        {item.text}
      </text>
    );
  }
  const boxW = 640;
  const boxH = 180;
  return (
    <foreignObject
      key={key}
      x={Number((item.x - boxW / 2).toFixed(2))}
      y={Number((item.y - boxH / 2).toFixed(2))}
      width={boxW}
      height={boxH}
      style={{ overflow: "visible", pointerEvents: "none" }}
    >
      <div
        suppressHydrationWarning
        className="concepts-manim-tex"
        style={{
          color: item.color,
          opacity: Number(item.opacity.toFixed(3)),
          transform: `scale(${Number(item.scale.toFixed(4))})`,
        }}
        dangerouslySetInnerHTML={{ __html: item.html }}
      />
    </foreignObject>
  );
}
