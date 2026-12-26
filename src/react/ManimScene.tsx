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
  /** Custom interactive slider definitions (opt-in when `showParams` is enabled) */
  params?: ManimParamSpec[];
  /** Fixed parameter overrides */
  paramValues?: Record<string, number>;
  /** Auto-play on mount (defaults to true for ambient 3Blue1Brown-style looping visuals) */
  autoPlay?: boolean;
  /** Loop playback continuously (defaults to true) */
  loop?: boolean;
  /** Seconds to hold the completed final frame before looping back to 0 (defaults to 1.6s) */
  loopHold?: number;
  /** Show manual video-style playback toolbar (defaults to false for clean looping figures) */
  controls?: boolean;
  /** Show built-in parameter sliders (defaults to false) */
  showParams?: boolean;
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
  paramValues: externalParamValues,
  autoPlay = true,
  loop = true,
  loopHold = 1.6,
  controls = false,
  showParams: initialShowParams = false,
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

  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [inViewport, setInViewport] = useState(true);
  const [speedIndex, setSpeedIndex] = useState(1); // 1x
  const cardRef = useRef<HTMLElement | null>(null);

  const builtScene = useMemo(() => {
    if (setup) return setup(resolvedParams);
    if (preset) return preset.build(resolvedParams);
    return new Scene();
  }, [setup, preset, resolvedParams]);

  const totalDuration = builtScene.getTotalDuration();
  // SSR renders the completed diagram (totalDuration) so static HTML / SEO / no-JS snapshots are rich;
  // client autoPlay immediately begins the smooth loop from 0.
  const [time, setTime] = useState(() => totalDuration);
  const [showParams, setShowParams] = useState(initialShowParams);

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

  // Start loop from t = 0 on client mount when autoPlay is enabled
  const didAutoStartRef = useRef(false);
  useEffect(() => {
    if (autoPlay && !didAutoStartRef.current) {
      didAutoStartRef.current = true;
      setTime(0);
      setIsPlaying(true);
    }
  }, [autoPlay]);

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

  // Playback loop via requestAnimationFrame (includes end-of-cycle hold time before looping)
  const cycleSpan = loop ? totalDuration + Math.max(0, loopHold) : totalDuration;
  const playCursorRef = useRef(0);

  useEffect(() => {
    playCursorRef.current = time;
  }, [time]);

  useEffect(() => {
    if (!isPlaying || !inViewport) return;
    let rafId = 0;
    let lastTs = performance.now();
    const speed = SPEEDS[speedIndex];

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000) * speed;
      lastTs = now;
      const nextCursor = playCursorRef.current + dt;

      if (nextCursor >= cycleSpan) {
        if (loop) {
          playCursorRef.current = 0;
          setTime(0);
        } else {
          playCursorRef.current = totalDuration;
          setTime(totalDuration);
          setIsPlaying(false);
          return;
        }
      } else {
        playCursorRef.current = nextCursor;
        setTime(Math.min(totalDuration, nextCursor));
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, inViewport, speedIndex, totalDuration, cycleSpan, loop]);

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

  const handleTogglePlay = useCallback(() => {
    if (!isPlaying && time >= totalDuration - 0.02) {
      playCursorRef.current = 0;
      setTime(0);
    }
    setIsPlaying((p) => !p);
  }, [isPlaying, time, totalDuration]);

  const handleRestart = useCallback(() => {
    playCursorRef.current = 0;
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
      playCursorRef.current = steps[nextIdx].time;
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
  const progressPct = Math.min(100, Math.max(0, (time / totalDuration) * 100));

  return (
    <figure
      ref={cardRef}
      className={`concepts-manim-card concepts-manim-theme-${theme} ${className}`.trim()}
      data-manim-3d={is3D ? "true" : "false"}
    >
      {(displayTitle || activeStep || (controls && paramSpecs.length > 0)) && (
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
            {controls && paramSpecs.length > 0 && (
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

        {!controls && (
          <div className="concepts-manim-loop-track" aria-hidden="true">
            <div
              className="concepts-manim-loop-fill"
              style={{ width: `${progressPct.toFixed(1)}%` }}
            />
          </div>
        )}
      </div>

      {controls && (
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
                const nextT = parseFloat(e.target.value);
                playCursorRef.current = nextT;
                setTime(nextT);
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
      )}

      {showParams && paramSpecs.length > 0 && (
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
