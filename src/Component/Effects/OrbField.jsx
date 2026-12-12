import { useEffect, useRef } from "react";
import { useTheme } from "../Context/ThemeContext";
import { VERTEX, FRAGMENT, ORB_COUNT } from "./orbShader";

// Where each orb likes to rest: x and y run from -1 to 1 across the panel, r is the
// radius against half the panel's height. "pearl" orbs are solid, the rest are glass.
const LAYOUTS = {
  hero: {
    wide: [
      { x: 0.6, y: 0.02, r: 0.6 },
      { x: 0.25, y: -0.46, r: 0.27, pearl: true },
      { x: 0.89, y: 0.5, r: 0.3, pearl: true },
      { x: 0.31, y: 0.46, r: 0.2 },
      { x: 0.91, y: -0.52, r: 0.22 },
      { x: 0.1, y: 0.1, r: 0.09, pearl: true },
      { x: 0.44, y: 0.82, r: 0.1 },
    ],
    tall: [
      { x: 0.56, y: -0.18, r: 0.42 },
      { x: -0.06, y: -0.5, r: 0.17, pearl: true },
      { x: 0.84, y: 0.46, r: 0.2, pearl: true },
      { x: 0.5, y: 0.36, r: 0.12 },
      { x: 0.86, y: -0.74, r: 0.15 },
      { x: 0.14, y: -0.02, r: 0.06, pearl: true },
      { x: 0.62, y: 0.82, r: 0.09 },
    ],
  },
  auth: {
    wide: [
      { x: -0.72, y: 0.6, r: 0.3 },
      { x: 0.8, y: 0.42, r: 0.36, pearl: true },
      { x: -0.76, y: -0.56, r: 0.36, pearl: true },
      { x: 0.72, y: -0.5, r: 0.42 },
      { x: 0.2, y: 0.84, r: 0.14 },
      { x: -0.3, y: -0.9, r: 0.14 },
      { x: 0.92, y: -0.02, r: 0.09, pearl: true },
    ],
  },
};
LAYOUTS.auth.tall = [
  { x: -0.6, y: 0.66, r: 0.16 },
  { x: 0.66, y: 0.7, r: 0.2, pearl: true },
  { x: -0.62, y: -0.62, r: 0.22, pearl: true },
  { x: 0.56, y: -0.66, r: 0.27 },
  { x: 0.02, y: 0.88, r: 0.07 },
  { x: -0.12, y: -0.84, r: 0.09 },
  { x: 0.8, y: 0.06, r: 0.06, pearl: true },
];

function createProgram(gl) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  return program;
}

// Glass and pearl orbs, drawn live: they refract the light behind them, drift, bump
// into each other and move away from the pointer. Purely decorative. Without WebGL the
// canvas stays empty and the panel's own colour shows.
export default function OrbField({ layout = "hero", className = "" }) {
  const canvasRef = useRef(null);
  const { theme } = useTheme();
  const darkRef = useRef(theme === "dark" ? 1 : 0);
  const redrawRef = useRef(null);

  useEffect(() => {
    darkRef.current = theme === "dark" ? 1 : 0;
    redrawRef.current?.();
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });
    if (!gl) return;

    let program;
    try {
      program = createProgram(gl);
    } catch (err) {
      console.error("Orbs could not start:", err);
      return;
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name) => gl.getUniformLocation(program, name);
    const uRes = uniform("uRes");
    const uTime = uniform("uTime");
    const uDark = uniform("uDark");
    const uOrb = uniform("uOrb");
    const uPearl = uniform("uPearl");

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0, y: 0, active: false };
    const orbData = new Float32Array(ORB_COUNT * 4);
    const pearlData = new Float32Array(ORB_COUNT);

    let orbs = [];
    let aspect = 1;
    let quality = Math.min(window.devicePixelRatio || 1, 1.75);
    let dark = darkRef.current;
    let frame = 0;
    let last = 0;
    let clock = 0;
    let slowFrames = 0;
    let visible = true;

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      canvas.width = Math.round(w * quality);
      canvas.height = Math.round(h * quality);
      gl.viewport(0, 0, canvas.width, canvas.height);
      aspect = w / h;

      const places = LAYOUTS[layout][aspect > 1.9 || (layout === "auth" && w > 420 && h > 420) ? "wide" : "tall"];
      orbs = places.map((place, i) => {
        // on a narrow panel the radius follows the width, so nothing outgrows it
        const r = place.r * Math.min(1, aspect * 0.95);
        const home = { x: place.x * aspect, y: place.y };
        const old = orbs[i];
        return {
          home, r, pearl: place.pearl ? 1 : 0, phase: i * 2.4,
          x: old ? old.x : home.x,
          y: old ? old.y : home.y - (still ? 0 : 2.2 + i * 0.25), // float up into place
          vx: old ? old.vx : 0,
          vy: old ? old.vy : 0,
        };
      });
    };

    const step = (dt) => {
      clock += dt;
      orbs.forEach((o, i) => {
        const driftX = Math.sin(clock * 0.33 + o.phase) * 0.07;
        const driftY = Math.cos(clock * 0.42 + o.phase * 1.3) * 0.09;
        let ax = (o.home.x + driftX - o.x) * 3.2;
        let ay = (o.home.y + driftY - o.y) * 3.2;

        if (pointer.active) {
          const dx = o.x - pointer.x;
          const dy = o.y - pointer.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const reach = o.r + 0.42;
          if (d < reach) {
            const push = ((reach - d) / reach) * 11;
            ax += (dx / d) * push;
            ay += (dy / d) * push;
          }
        }

        // soft collisions: bigger orbs move less
        orbs.forEach((other, j) => {
          if (i === j) return;
          const dx = o.x - other.x;
          const dy = o.y - other.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const overlap = o.r + other.r + 0.03 - d;
          if (overlap > 0) {
            const share = other.r / (o.r + other.r);
            ax += (dx / d) * overlap * 60 * share;
            ay += (dy / d) * overlap * 60 * share;
          }
        });

        const drag = Math.exp(-2.1 * dt);
        o.vx = (o.vx + ax * dt) * drag;
        o.vy = (o.vy + ay * dt) * drag;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
      });
    };

    const draw = () => {
      orbs.forEach((o, i) => {
        orbData.set([o.x, o.y, o.pearl ? -0.1 : 0, o.r], i * 4);
        pearlData[i] = o.pearl;
      });
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, clock);
      gl.uniform1f(uDark, dark);
      gl.uniform4fv(uOrb, orbData);
      gl.uniform1fv(uPearl, pearlData);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now) => {
      const elapsed = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      dark += (darkRef.current - dark) * Math.min(1, elapsed * 4);
      step(Math.min(elapsed, 1 / 30));
      draw();

      // on a slow phone, draw fewer pixels rather than dropping frames
      slowFrames = elapsed > 0.026 && elapsed < 0.2 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 24 && quality > 0.7) {
        quality *= 0.75;
        slowFrames = 0;
        resize();
      }
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      if (still || frame || !visible || document.hidden) return;
      last = 0;
      frame = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    redrawRef.current = () => {
      if (!still) return;
      dark = darkRef.current;
      draw();
    };

    const onPointerMove = (e) => {
      const box = canvas.getBoundingClientRect();
      pointer.active = e.clientY >= box.top && e.clientY <= box.bottom && e.clientX >= box.left && e.clientX <= box.right;
      pointer.x = (((e.clientX - box.left) / box.width) * 2 - 1) * aspect;
      pointer.y = 1 - ((e.clientY - box.top) / box.height) * 2;
    };
    const onPointerEnd = () => { pointer.active = false; };
    const onVisibility = () => (document.hidden ? stop() : start());

    const sizeObserver = new ResizeObserver(() => { resize(); if (still) draw(); });
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start(); else stop();
    });

    resize();
    draw();
    sizeObserver.observe(canvas);
    viewObserver.observe(canvas);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      redrawRef.current = null;
      sizeObserver.disconnect();
      viewObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteProgram(program);
    };
  }, [layout]);

  return <canvas ref={canvasRef} className={`orbField ${className}`} aria-hidden="true" />;
}
