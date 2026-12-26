"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
} from "lucide-react";
import type { Renderable } from "../core/mobject";
import { Scene } from "../core/scene";
import {
  MANIM_PRESETS,
  type ManimParamSpec,
  type ManimPresetDefinition,
} from "../presets";

export interface ManimSceneProps {
  /** Built-in preset ID (e.g. "linear-transformation", "gradient-descent-3d", "self-attention") */
  scene?: string;
  /** Custom scene builder function for bespoke MDX animations */
  setup?: (params: Record<string, number>) => Scene;
  /** Optional title displayed in the header bar */
  title?: string;
  /** Optional caption displayed below the stage */
  caption?: string;
  /** Custom interactive slider definitions */
  params?: ManimParamSpec[];
  /** Auto-play on mount (defaults to false for calm editorial reading) */
  autoPlay?: boolean;
  /** Loop playback when reaching the end */
  loop?: boolean;
  /** Visual theme: "3b1b" (classic dark slate) or "concepts" (uses site surface tokens) */
  theme?: "3b1b" | "concepts";
  /** Aspect ratio width/height (default 16/9) */
  aspectRatio?: number;
  /** Additional CSS class */
  className?: string;
}

const SPEEDS = [0.5, 1, 1.5, 2] as const;

export function ManimScene({
  scene: presetId,
  setup,
  title,
  caption,
  params: customParams,
  autoPlay = false,
  loop = false,
  theme = "3b1b",
  aspectRatio = 16 / 9,
  className = "",
}: ManimSceneProps) {
  const preset: ManimPresetDefinition | undefined = presetId
    ? MANIM_PRESETS[presetId]
    : undefined;

  const paramSpecs = useMemo(
    () => customParams ?? preset?.params ?? [],
    [customParams, preset],
  );

  const [paramValues, setParamValues] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const p of paramSpecs) initial[p.key] = p.defaultValue;
    return initial;
  });

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [speedIndex, setSpeedIndex] = useState(1); // 1x

  const builtScene = useMemo(() => {
    if (setup) return setup(paramValues);
    if (preset) return preset.build(paramValues);
    return new Scene();
  }, [setup, preset, paramValues]);

  const totalDuration = builtScene.getTotalDuration();
  const [time, setTime] = useState(() => (autoPlay ? 0 : totalDuration));
  const [showParams, setShowParams] = useState(paramSpecs.length > 0);

  // Interactive 3D camera orbit override
  const [orbitDelta, setOrbitDelta] = useState<{
    phiOffset: number;
    thetaOffset: number;
    zoomScale: number;
  }>({ phiOffset: 0, thetaOffset: 0, zoomScale: 1 });
  const dragRef = useRef<{
    active: boolean;
    x: number;
    y: number;
    phi0: number;
    theta0: number;
  } | null>(null);
  const steps = useMemo(() => builtScene.getSteps(), [builtScene]);
  const is3D = builtScene.camera.is3D || Boolean(preset?.is3D);

  // Playback loop via requestAnimationFrame
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const speed = SPEEDS[speedIndex];

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000) * speed;
      lastTs = now;
      setTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          if (loop) return 0;
          setIsPlaying(false);
          return totalDuration;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speedIndex, totalDuration, loop]);

  // Evaluate scene frame deterministically at current `time`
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
      phi: Math.max(0.05, Math.min(Math.PI - 0.05, baseFrame.camera.phi + orbitDelta.phiOffset)),
      theta: baseFrame.camera.theta + orbitDelta.thetaOffset,
      zoom: Math.max(0.4, Math.min(2.5, baseFrame.camera.zoom * orbitDelta.zoomScale)),
    });
  }, [builtScene, time, is3D, orbitDelta]);

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && time >= totalDuration - 0.02) {
      setTime(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, time, totalDuration]);

  const handleRestart = useCallback(() => {
    setTime(0);
    setOrbitDelta({ phiOffset: 0, thetaOffset: 0, zoomScale: 1 });
    setIsPlaying(true);
  }, []);

  const handleStep = useCallback(
    (delta: number) => {
      if (steps.length === 0) return;
      setIsPlaying(false);
      const nextIdx = Math.max(
        0,
        Math.min(steps.length - 1, frame.activeStepIndex + delta),
      );
      setTime(steps[nextIdx].time);
    },
    [steps, frame.activeStepIndex],
  );

  // 3D pointer drag handlers
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!is3D) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      phi0: orbitDelta.phiOffset,
      theta0: orbitDelta.thetaOffset,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current?.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setOrbitDelta((prev) => ({
      ...prev,
      thetaOffset: dragRef.current!.theta0 - dx * 0.008,
      phiOffset: dragRef.current!.phi0 + dy * 0.008,
    }));
  };

  const handlePointerUp = () => {
    if (dragRef.current) dragRef.current.active = false;
  };

  const displayTitle = title ?? preset?.title;
  const displayCaption = caption ?? preset?.caption;
  const activeStep = steps[frame.activeStepIndex];

  return (
    <figure
      className={`concepts-manim-card concepts-manim-theme-${theme} ${className}`.trim()}
      data-manim-3d={is3D ? "true" : "false"}
    >
      {(displayTitle || activeStep || paramSpecs.length > 0) && (
        <div className="concepts-manim-header">
          <div className="concepts-manim-title-group">
            {displayTitle && (
              <span className="concepts-manim-title">{displayTitle}</span>
            )}
            {activeStep && (
              <span className="concepts-manim-step-pill">{activeStep.label}</span>
            )}
          </div>
          <div className="concepts-manim-header-actions">
            {is3D && (
              <span className="concepts-manim-hint">Drag to orbit 3D</span>
            )}
            {paramSpecs.length > 0 && (
              <button
                type="button"
                className="concepts-manim-icon-btn"
                onClick={() => setShowParams((s) => !s)}
                aria-label="Toggle parameters"
                title="Parameters"
              >
                <SlidersHorizontal size={15} />
              </button>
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
          className={`concepts-manim-svg ${is3D ? "concepts-manim-svg-3d" : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {frame.renderables.map((item, idx) => renderItem(item, idx))}
        </svg>
      </div>

      <div className="concepts-manim-controls">
        <button
          type="button"
          className="concepts-manim-icon-btn"
          onClick={handleTogglePlay}
          aria-label={isPlaying ? "Pause animation" : "Play animation"}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>

        <button
          type="button"
          className="concepts-manim-icon-btn"
          onClick={handleRestart}
          aria-label="Restart animation"
          title="Restart"
        >
          <RotateCcw size={15} />
        </button>

        {steps.length > 1 && (
          <>
            <button
              type="button"
              className="concepts-manim-icon-btn"
              onClick={() => handleStep(-1)}
              aria-label="Previous step"
              title="Previous step"
            >
              <SkipBack size={15} />
            </button>
            <button
              type="button"
              className="concepts-manim-icon-btn"
              onClick={() => handleStep(1)}
              aria-label="Next step"
              title="Next step"
            >
              <SkipForward size={15} />
            </button>
          </>
        )}

        <div className="concepts-manim-scrubber-wrap">
          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.01}
            value={time}
            onChange={(e) => {
              setIsPlaying(false);
              setTime(parseFloat(e.target.value));
            }}
            className="concepts-manim-scrubber"
            aria-label="Animation timeline"
          />
          {steps.length > 1 && (
            <div className="concepts-manim-markers" aria-hidden="true">
              {steps.map((s, i) => (
                <span
                  key={`${s.label}-${i}`}
                  className="concepts-manim-marker"
                  style={{ left: `${(s.time / totalDuration) * 100}%` }}
                />
              ))}
            </div>
          )}
        </div>

        <span className="concepts-manim-time">
          {time.toFixed(1)}s / {totalDuration.toFixed(1)}s
        </span>

        <button
          type="button"
          className="concepts-manim-speed-btn"
          onClick={() => setSpeedIndex((i) => (i + 1) % SPEEDS.length)}
          title="Playback speed"
        >
          {SPEEDS[speedIndex]}×
        </button>
      </div>

      {showParams && paramSpecs.length > 0 && (
        <div className="concepts-manim-params">
          {paramSpecs.map((spec) => {
            const val = paramValues[spec.key] ?? spec.defaultValue;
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
                    setParamValues((prev) => ({ ...prev, [spec.key]: nextVal }));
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
  // KaTeX MathTex rendered inside SVG foreignObject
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
