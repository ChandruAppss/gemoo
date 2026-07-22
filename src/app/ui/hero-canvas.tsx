"use client";

/**
 * Interactive mouse-trail hero background.
 * Adapted from 21st.dev "Hero 1" (Canvas) by Ali Imam / designali —
 * re-tokenized to Gemooo blue (not rainbow), perf-capped, and hard-disabled
 * for reduced-motion, touch, and small screens. Scoped to the hero section,
 * pointer-events:none, with a real unmount cleanup (the original leaked its rAF).
 */
import { useEffect, useRef } from "react";
import s from "../home.module.css";

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const CONF = { friction: 0.5, trails: 34, size: 26, dampening: 0.025, tension: 0.99 };

export function HeroCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    // Only run where it helps: skip touch, small screens, and reduced-motion.
    const m = window.matchMedia;
    if (
      m("(prefers-reduced-motion: reduce)").matches ||
      m("(pointer: coarse)").matches ||
      window.innerWidth < 768
    ) {
      return;
    }

    const cx = canvas.getContext("2d");
    if (!cx) return;

    const pos = { x: 0, y: 0 };
    let lines: Line[] = [];
    let running = true;
    let raf = 0;

    class Line {
      spring: number;
      friction: number;
      nodes: Node[];
      constructor(spring: number) {
        this.spring = spring + 0.1 * Math.random() - 0.05;
        this.friction = CONF.friction + 0.01 * Math.random() - 0.005;
        this.nodes = Array.from({ length: CONF.size }, () => ({ x: pos.x, y: pos.y, vx: 0, vy: 0 }));
      }
      update() {
        let e = this.spring;
        const head = this.nodes[0];
        head.vx += (pos.x - head.x) * e;
        head.vy += (pos.y - head.y) * e;
        for (let i = 0; i < this.nodes.length; i++) {
          const n = this.nodes[i];
          if (i > 0) {
            const p = this.nodes[i - 1];
            n.vx += (p.x - n.x) * e;
            n.vy += (p.y - n.y) * e;
            n.vx += p.vx * CONF.dampening;
            n.vy += p.vy * CONF.dampening;
          }
          n.vx *= this.friction;
          n.vy *= this.friction;
          n.x += n.vx;
          n.y += n.vy;
          e *= CONF.tension;
        }
      }
      draw(g: CanvasRenderingContext2D) {
        let a = 1;
        const last = this.nodes.length - 2;
        let x = this.nodes[0].x;
        let y = this.nodes[0].y;
        g.beginPath();
        g.moveTo(x, y);
        for (; a < last; a++) {
          const e = this.nodes[a];
          const t = this.nodes[a + 1];
          x = 0.5 * (e.x + t.x);
          y = 0.5 * (e.y + t.y);
          g.quadraticCurveTo(e.x, e.y, x, y);
        }
        const e = this.nodes[a];
        const t = this.nodes[a + 1];
        g.quadraticCurveTo(e.x, e.y, t.x, t.y);
        g.stroke();
        g.closePath();
      }
    }

    const resize = () => {
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    const move = (e: MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      pos.x = e.clientX - r.left;
      pos.y = e.clientY - r.top;
    };

    const render = () => {
      if (!running) return;
      cx.globalCompositeOperation = "source-over";
      cx.clearRect(0, 0, canvas.width, canvas.height);
      cx.globalCompositeOperation = "lighter";
      // royal-blue drift (220–230°) instead of the original rainbow sweep —
      // lower lightness keeps it our brand blue, not neon cyan
      const hue = 225 + Math.sin(Date.now() * 0.0002) * 5;
      cx.strokeStyle = `hsla(${Math.round(hue)}, 88%, 48%, 0.05)`;
      cx.lineWidth = 7;
      for (const l of lines) {
        l.update();
        l.draw(cx);
      }
      raf = requestAnimationFrame(render);
    };

    resize();
    pos.x = canvas.width / 2;
    pos.y = canvas.height / 2;
    lines = Array.from({ length: CONF.trails }, (_, i) => new Line(0.45 + (i / CONF.trails) * 0.025));
    window.addEventListener("mousemove", move);
    window.addEventListener("resize", resize);
    render();

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className={s.heroCanvas} aria-hidden="true" />;
}
