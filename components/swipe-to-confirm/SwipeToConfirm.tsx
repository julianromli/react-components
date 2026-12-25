import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  createSpringValue,
  usePrefersReducedMotion,
} from "./useSpringValue";
import "./swipe-to-confirm.css";

export interface SwipeToConfirmProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "onReset" | "children"> {
  /** Track label, e.g. "Swipe to pay €24.90". */
  label: string;
  /** Shown in the track once confirmed. Pass null to show nothing. */
  completedLabel?: ReactNode;
  /** Reset link under the track. Omit to hide it. */
  resetLabel?: ReactNode;
  /** Controlled completed state. */
  completed?: boolean;
  /** Uncontrolled initial completed state. */
  defaultCompleted?: boolean;
  onConfirm?: () => void;
  onReset?: () => void;
  /** Hop the thumb in the swipe direction when the user taps it. */
  answerWrongGesture?: boolean;
  /** Pointer travel under this many px counts as a tap. */
  tapThresholdPx?: number;
  /**
   * Velocity (px/s) given to the thumb on a tap.
   * Default 1240 hops about 27px, matching the reference video.
   * Pass 640 for the subtler hop written in the original post.
   */
  tapVelocity?: number;
  /** Fraction of the travel (0–1) past which releasing confirms. */
  confirmThreshold?: number;
  /** Release velocity (px/s) that confirms a flick past 30% of the travel. */
  flickVelocity?: number;
  disabled?: boolean;
  /** Accessible name for the thumb. Defaults to the label. */
  thumbLabel?: string;
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Rubber-band resistance past either end of the track.
function rubberBand(distance: number, dimension: number) {
  const c = 0.55;
  return (distance * dimension * c) / (dimension + c * distance);
}

const CHEVRON = [
  [13, 8.5],
  [20.5, 16],
  [13, 23.5],
] as const;
const CHECK = [
  [9.5, 16.5],
  [14, 21],
  [22.5, 11.5],
] as const;

const THUMB_SPRING = { stiffness: 330, damping: 28 };
// Distance (px) before the end over which the dot is absorbed by the thumb.
const SWALLOW_PX = 48;

const MORPH_SPRING = { stiffness: 260, damping: 26 };

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  startThumb: number;
  maxMoved: number;
  lastX: number;
  lastTime: number;
  velocity: number;
}

export function SwipeToConfirm({
  label,
  completedLabel = "Paid",
  resetLabel,
  completed,
  defaultCompleted = false,
  onConfirm,
  onReset,
  answerWrongGesture = true,
  tapThresholdPx = 5,
  tapVelocity = 1240,
  confirmThreshold = 0.85,
  flickVelocity = 800,
  disabled = false,
  thumbLabel,
  className,
  ...rest
}: SwipeToConfirmProps) {
  const isControlled = completed !== undefined;
  const [internalCompleted, setInternalCompleted] = useState(defaultCompleted);
  const isCompleted = isControlled ? completed : internalCompleted;
  const reducedMotion = usePrefersReducedMotion();
  const gooId = "stc-goo-" + useId().replace(/:/g, "");

  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const shapeRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const iconRef = useRef<SVGPolylineElement>(null);

  const metrics = useRef({ max: 0, thumb: 0, inset: 0 });
  const drag = useRef<DragState | null>(null);
  const completedRef = useRef(isCompleted);
  const reducedRef = useRef(reducedMotion);
  const dragVelocity = useRef(0);
  const keyboardConfirm = useRef(false);
  const resetFocusPending = useRef(false);
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const focusResetPending = useRef(false);

  const [s] = useState(() => ({
    x: createSpringValue(0, THUMB_SPRING),
    stretch: createSpringValue(0, { stiffness: 300, damping: 24 }),
    icon: createSpringValue(isCompleted ? 1 : 0, MORPH_SPRING),
    pop: createSpringValue(1, { stiffness: 420, damping: 18 }),
  }));

  const render = useCallback(() => {
    const { max } = metrics.current;
    const x = s.x.value;
    const progress = max > 0 ? clamp(x / max, 0, 1) : 0;
    const done = completedRef.current;
    const reduced = reducedRef.current;

    // Velocity-based squash and stretch while the thumb is moving.
    const v = Math.abs(s.x.velocity);
    const stretchTarget =
      reduced
        ? 0
        : clamp((drag.current ? Math.abs(dragVelocity.current) : v) / 9000, 0, 0.22);
    if (Math.abs(stretchTarget - s.stretch.target) > 0.005) {
      s.stretch.setTarget(stretchTarget);
    }
    const stretch = reduced ? 0 : s.stretch.value;
    const pop = reduced ? 1 : s.pop.value;
    const sx = (1 + stretch) * pop;
    const sy = (1 - stretch * 0.6) * pop;

    const shape = shapeRef.current;
    const thumb = thumbRef.current;
    if (shape) {
      shape.style.transform = `translate3d(${x}px, 0, 0) scale(${sx}, ${sy})`;
    }
    if (thumb) {
      thumb.style.transform = `translate3d(${x}px, 0, 0) scale(${pop.toFixed(3)})`;
      if (!done) {
        const now = Math.round(progress * 100);
        if (thumb.getAttribute("aria-valuenow") !== String(now)) {
          thumb.setAttribute("aria-valuenow", String(now));
        }
      }
    }

    const labelEl = labelRef.current;
    if (labelEl) {
      // Fade the label as the thumb travels over it, gone by ~55% of the way.
      labelEl.style.opacity = done ? "0" : String(clamp(1 - progress / 0.55, 0, 1));
    }

    // Destination dot: swells as the thumb nears, then is swallowed by it.
    // The dot sits at the end of the travel. It swells as the thumb closes in,
    // then gets swallowed by the thumb (the goo filter merges the two shapes).
    const dot = dotRef.current;
    if (dot) {
      const swallowed = max > 0 ? clamp((x - (max - SWALLOW_PX)) / SWALLOW_PX, 0, 1) : 0;
      const near = clamp((progress - 0.55) / 0.4, 0, 1);
      const swell = reduced ? 1 : 1 + near * 0.9;
      dot.style.transform = `scale(${(swell * (1 - swallowed)).toFixed(3)})`;
    }

    const icon = iconRef.current;
    if (icon) {
      const t = clamp(s.icon.value, 0, 1);
      const pts = CHEVRON.map((p, i) => {
        const c = CHECK[i];
        return `${lerp(p[0], c[0], t).toFixed(2)},${lerp(p[1], c[1], t).toFixed(2)}`;
      });
      icon.setAttribute("points", pts.join(" "));
    }
  }, [s]);

  const measure = useCallback(() => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;
    const cs = getComputedStyle(track);
    const inset = parseFloat(cs.getPropertyValue("--stc-inset")) || 0;
    const t = thumb.offsetHeight;
    const max = Math.max(0, track.clientWidth - t - inset * 2);
    metrics.current = { max, thumb: t, inset };
    if (completedRef.current) s.x.jump(max);
    else if (!drag.current && s.x.target > max) s.x.jump(max);
    else if (!drag.current && s.x.target !== 0 && s.x.target !== max) s.x.jump(0);
    render();
  }, [render, s]);

  useLayoutEffect(() => {
    const all = [s.x, s.stretch, s.icon, s.pop];
    all.forEach((spring) => spring.onUpdate(render));
    measure();
    const ro = new ResizeObserver(measure);
    if (trackRef.current) ro.observe(trackRef.current);
    return () => {
      ro.disconnect();
      all.forEach((spring) => spring.stop());
    };
  }, [measure, render, s]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
    [s.x, s.stretch, s.icon, s.pop].forEach((spring) =>
      spring.setReducedMotion(reducedMotion),
    );
    render();
  }, [reducedMotion, render, s]);

  // React to completed changes (from this component or from the parent).
  const mounted = useRef(false);
  useLayoutEffect(() => {
    const was = completedRef.current;
    completedRef.current = isCompleted;
    const { max } = metrics.current;
    if (!mounted.current) {
      mounted.current = true;
      if (isCompleted) {
        s.x.jump(max);
        s.icon.jump(1);
      }
      render();
      return;
    }
    if (was === isCompleted) return;
    if (isCompleted) {
      if (keyboardConfirm.current) {
        keyboardConfirm.current = false;
        s.x.jump(max);
        s.icon.jump(1);
      } else {
        s.x.setTarget(max);
        s.icon.setTarget(1);
      }
      if (focusResetPending.current) {
        focusResetPending.current = false;
        resetButtonRef.current?.focus({ preventScroll: true });
      }
      if (!reducedRef.current && s.x.value !== max) {
        s.pop.jump(0.86);
        s.pop.setTarget(1);
      }
    } else {
      s.x.setTarget(0);
      s.icon.setTarget(0);
      if (resetFocusPending.current) {
        resetFocusPending.current = false;
        // Only hand focus back when the reset button had it (keyboard/AT users).
        thumbRef.current?.focus({ preventScroll: true });
      }
    }
    render();
  }, [isCompleted, render, s]);

  const confirm = useCallback(
    (releaseVelocity = 0, instant = false) => {
      if (completedRef.current || disabled) return;
      keyboardConfirm.current = instant;
      focusResetPending.current =
        instant &&
        resetButtonRef.current !== null &&
        document.activeElement === thumbRef.current;
      if (instant) s.x.jump(metrics.current.max);
      else s.x.setTarget(metrics.current.max, releaseVelocity);
      if (!isControlled) setInternalCompleted(true);
      onConfirm?.();
    },
    [disabled, isControlled, onConfirm, s],
  );

  const reset = useCallback((keyboard: boolean) => {
    if (!completedRef.current || disabled) return;
    // Pointer users don't need focus moved; keyboard users get it back on the thumb.
    resetFocusPending.current = keyboard;
    if (!isControlled) setInternalCompleted(false);
    onReset?.();
  }, [disabled, isControlled, onReset]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || completedRef.current || drag.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const thumb = thumbRef.current;
    if (!thumb) return;
    if (!(e.target as HTMLElement).closest(".stc-thumb")) return;
    // Grabbing mid-flight catches the thumb where it is.
    s.x.stop();
    drag.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startThumb: s.x.value,
      maxMoved: 0,
      lastX: e.clientX,
      lastTime: e.timeStamp,
      velocity: 0,
    };
    dragVelocity.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    d.maxMoved = Math.max(
      d.maxMoved,
      Math.hypot(e.clientX - d.startX, e.clientY - d.startY),
    );
    const dt = (e.timeStamp - d.lastTime) / 1000;
    if (dt > 0) {
      const v = (e.clientX - d.lastX) / dt;
      d.velocity = d.velocity * 0.2 + v * 0.8;
      dragVelocity.current = d.velocity;
      d.lastX = e.clientX;
      d.lastTime = e.timeStamp;
    }
    if (d.maxMoved < tapThresholdPx) return;
    const { max } = metrics.current;
    let next = d.startThumb + (e.clientX - d.startX);
    if (next < 0) next = -rubberBand(-next, 80);
    if (next > max) next = max + rubberBand(next - max, 80);
    s.x.set(next);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const { max } = metrics.current;
    const x = s.x.value;
    if (cancelled) {
      s.x.setTarget(0);
      return;
    }
    if (d.maxMoved < tapThresholdPx) {
      // A tap on something that must be swiped: answer it by showing the swipe.
      s.x.setTarget(0);
      if (answerWrongGesture) s.x.impulse(tapVelocity);
      return;
    }
    const idle = e.timeStamp - d.lastTime > 80;
    const velocity = idle ? 0 : d.velocity;
    const passed = max > 0 && x >= max * confirmThreshold;
    const flicked = velocity > flickVelocity && x > max * 0.3;
    if (passed || flicked) confirm(Math.max(0, velocity));
    else s.x.setTarget(0, velocity);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || completedRef.current) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight" || e.key === "End") {
      e.preventDefault();
      confirm(0, true);
    } else if (e.key === "ArrowLeft" || e.key === "Home") {
      e.preventDefault();
      s.x.setTarget(0);
    }
  };

  const hasReset = resetLabel !== undefined && resetLabel !== null;
  const showCompletedLabel = completedLabel !== undefined && completedLabel !== null;

  return (
    <div
      {...rest}
      ref={rootRef}
      className={["stc", className].filter(Boolean).join(" ")}
      data-state={isCompleted ? "completed" : "idle"}
      data-disabled={disabled ? "" : undefined}
      data-has-reset={hasReset ? "" : undefined}
    >
      <div
        ref={trackRef}
        className="stc-track"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endDrag(e, false)}
        onPointerCancel={(e) => endDrag(e, true)}
      >
        <svg className="stc-defs" aria-hidden="true" focusable="false">
          <defs>
            <filter id={gooId} x="-20%" y="-40%" width="140%" height="180%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="3" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11"
              />
            </filter>
          </defs>
        </svg>

        <div
          className="stc-goo"
          aria-hidden="true"
          style={{ filter: `url(#${gooId})` } as CSSProperties}
        >
          <div ref={dotRef} className="stc-dot" />
          <div ref={shapeRef} className="stc-thumb-shape" />
        </div>

        <span ref={labelRef} className="stc-label" aria-hidden="true">
          {label}
        </span>
        {showCompletedLabel && (
          <span className="stc-completed-label" aria-hidden={!isCompleted}>
            {completedLabel}
          </span>
        )}

        <div
          ref={thumbRef}
          className="stc-thumb"
          role="slider"
          tabIndex={disabled || isCompleted ? -1 : 0}
          aria-label={thumbLabel ?? label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={isCompleted ? 100 : 0}
          aria-valuetext={isCompleted && typeof completedLabel === "string" ? completedLabel : undefined}
          aria-disabled={disabled || undefined}
          aria-hidden={isCompleted || undefined}
          onKeyDown={onKeyDown}
        >
          <svg
            className="stc-icon"
            viewBox="0 0 32 32"
            aria-hidden="true"
            focusable="false"
          >
            <polyline
              ref={iconRef}
              points="13,8.5 20.5,16 13,23.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {hasReset && (
        <div className="stc-reset-row">
          <button
            type="button"
            ref={resetButtonRef}
            className="stc-reset"
            onClick={(e) => reset(e.detail === 0)}
            disabled={disabled}
            tabIndex={isCompleted && !disabled ? 0 : -1}
            aria-hidden={!isCompleted || undefined}
          >
            {resetLabel}
          </button>
        </div>
      )}

      <span className="stc-sr-status" role="status" aria-live="polite">
        {isCompleted && typeof completedLabel === "string" ? completedLabel : ""}
      </span>
    </div>
  );
}
