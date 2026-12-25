import { useEffect, useState } from "react";

export interface SpringConfig {
  /** Spring constant. Higher = snappier. Default 330. */
  stiffness?: number;
  /** Resistance. Default 28 gives a damping ratio of ~0.77 at stiffness 330. */
  damping?: number;
  /** Default 1. */
  mass?: number;
  /** Settle thresholds. */
  restDelta?: number;
  restSpeed?: number;
}

export interface SpringController {
  readonly value: number;
  readonly velocity: number;
  readonly target: number;
  /** Animate toward a value, keeping the current velocity (interruptible). */
  setTarget(value: number, velocity?: number): void;
  /** Teleport to a value and stop. */
  jump(value: number): void;
  /** Add velocity in units per second, e.g. impulse(640). Ignored with reduced motion. */
  impulse(velocity: number): void;
  /** Freeze in place. */
  stop(): void;
  /** Move directly without physics, e.g. while the pointer drags. */
  set(value: number): void;
  onUpdate(listener: ((value: number) => void) | undefined): void;
  configure(config: SpringConfig): void;
  setReducedMotion(reduced: boolean): void;
  destroy(): void;
}

const MAX_STEP = 1 / 120;

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function createSpringValue(
  initial: number,
  config: SpringConfig = {},
): SpringController {
  let value = initial;
  let velocity = 0;
  let target = initial;
  let raf = 0;
  let last = 0;
  let reduced = prefersReducedMotion();
  let listener: ((value: number) => void) | undefined;
  let stiffness = config.stiffness ?? 330;
  let damping = config.damping ?? 28;
  let mass = config.mass ?? 1;
  const restDelta = config.restDelta ?? 0.05;
  const restSpeed = config.restSpeed ?? 0.05;

  const emit = () => listener?.(value);

  const stopLoop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const settle = () => {
    value = target;
    velocity = 0;
    stopLoop();
    emit();
  };

  const tick = (now: number) => {
    raf = 0;
    let dt = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    while (dt > 0) {
      const h = Math.min(dt, MAX_STEP);
      const force = -stiffness * (value - target) - damping * velocity;
      velocity += (force / mass) * h;
      value += velocity * h;
      dt -= h;
    }
    if (
      Math.abs(value - target) < restDelta &&
      Math.abs(velocity) < restSpeed
    ) {
      settle();
      return;
    }
    emit();
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  return {
    get value() {
      return value;
    },
    get velocity() {
      return velocity;
    },
    get target() {
      return target;
    },
    setTarget(next, v) {
      target = next;
      if (v !== undefined) velocity = v;
      if (reduced) {
        settle();
        return;
      }
      if (value === target && velocity === 0) return;
      start();
    },
    jump(next) {
      stopLoop();
      value = next;
      target = next;
      velocity = 0;
      emit();
    },
    impulse(v) {
      if (reduced) return;
      velocity += v;
      start();
    },
    stop() {
      stopLoop();
      target = value;
      velocity = 0;
    },
    set(next) {
      stopLoop();
      value = next;
      target = next;
      velocity = 0;
      emit();
    },
    onUpdate(next) {
      listener = next;
    },
    configure(next) {
      if (next.stiffness !== undefined) stiffness = next.stiffness;
      if (next.damping !== undefined) damping = next.damping;
      if (next.mass !== undefined) mass = next.mass;
    },
    setReducedMotion(next) {
      reduced = next;
      if (reduced && raf) settle();
    },
    destroy() {
      stopLoop();
      listener = undefined;
    },
  };
}

/** Tracks the user's prefers-reduced-motion setting. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);
  return reduced;
}

/**
 * A damped spring value that lives outside React's render cycle: read and
 * drive it through the returned controller inside effects or event handlers.
 */
export function useSpringValue(
  initial = 0,
  config: SpringConfig = {},
): SpringController {
  const [spring] = useState(() => createSpringValue(initial, config));
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    spring.setReducedMotion(reduced);
  }, [spring, reduced]);
  useEffect(() => () => spring.destroy(), [spring]);
  return spring;
}
