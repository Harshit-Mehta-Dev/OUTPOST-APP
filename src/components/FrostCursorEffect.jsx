import { useEffect, useRef } from 'react';

const MAX_TRAILS = 18;
const TRAIL_LIFETIME = 1150;

/** A lightweight frost overlay for the dashboard. Pointer paths briefly clear
 * the frost; it fades back in as the trail expires. */
export default function FrostCursorEffect() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d', { alpha: true });
    if (!canvas || !context) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const trails = [];
    let frostMarks = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastFrame = 0;
    let lastPointer = null;
    const onMotionPreferenceChange = () => draw();

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      // Stable, sparse ice crystals around the perimeter keep each frame cheap.
      let seed = 721;
      const random = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const count = width < 700 ? 58 : 108;
      frostMarks = Array.from({ length: count }, () => {
        const edge = Math.floor(random() * 4);
        const depth = 6 + random() * Math.min(96, width * 0.1);
        return {
          x: edge < 2 ? random() * width : (edge === 2 ? depth : width - depth),
          y: edge >= 2 ? random() * height : (edge === 0 ? depth : height - depth),
          length: 8 + random() * 30,
          angle: random() * Math.PI * 2,
          alpha: 0.075 + random() * 0.15,
          size: 0.7 + random() * 1.15,
        };
      });
    };

    const addTrail = (event) => {
      const point = { x: event.clientX, y: event.clientY, time: performance.now() };
      if (lastPointer) {
        const distance = Math.hypot(point.x - lastPointer.x, point.y - lastPointer.y);
        if (distance < 15 && point.time - lastPointer.time < 28) return;
      }
      trails.push(point);
      if (trails.length > MAX_TRAILS) trails.splice(0, trails.length - MAX_TRAILS);
      lastPointer = point;
    };

    const drawBranch = (mark) => {
      const half = mark.length / 2;
      context.save();
      context.translate(mark.x, mark.y);
      context.rotate(mark.angle);
      context.strokeStyle = `rgba(218, 242, 255, ${mark.alpha})`;
      context.lineWidth = mark.size;
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(-half, 0);
      context.lineTo(half, 0);
      context.moveTo(-half * 0.35, 0);
      context.lineTo(-half * 0.62, -3.4);
      context.moveTo(-half * 0.35, 0);
      context.lineTo(-half * 0.62, 3.4);
      context.moveTo(half * 0.28, 0);
      context.lineTo(half * 0.55, -3.4);
      context.moveTo(half * 0.28, 0);
      context.lineTo(half * 0.55, 3.4);
      context.stroke();
      context.restore();
    };

    const draw = (now = performance.now()) => {
      if (now - lastFrame < 30 && !reducedMotion.matches) {
        frame = window.requestAnimationFrame(draw);
        return;
      }
      lastFrame = now;
      context.clearRect(0, 0, width, height);

      const edgeSize = Math.min(150, Math.max(72, Math.min(width, height) * 0.16));
      context.fillStyle = 'rgba(205, 232, 255, 0.012)';
      context.fillRect(0, 0, width, height);
      const drawEdge = (x1, y1, x2, y2, fill) => {
        const edgeGradient = context.createLinearGradient(x1, y1, x2, y2);
        edgeGradient.addColorStop(0, 'rgba(190, 228, 255, 0.17)');
        edgeGradient.addColorStop(0.55, 'rgba(190, 228, 255, 0.055)');
        edgeGradient.addColorStop(1, 'rgba(190, 228, 255, 0)');
        context.fillStyle = edgeGradient;
        context.fillRect(...fill);
      };
      const edgeDepth = Math.min(112, Math.max(68, Math.min(width, height) * 0.14));
      drawEdge(0, 0, 0, edgeDepth, [0, 0, width, edgeDepth]);
      drawEdge(0, height, 0, height - edgeDepth, [0, height - edgeDepth, width, edgeDepth]);
      drawEdge(0, 0, edgeDepth, 0, [0, 0, edgeDepth, height]);
      drawEdge(width, 0, width - edgeDepth, 0, [width - edgeDepth, 0, edgeDepth, height]);

      // Cool, soft corner blooms make the glass effect visible without washing
      // out dashboard text or competing with dynamic campsite themes.
      const cornerGlow = (x, y) => {
        const gradient = context.createRadialGradient(x, y, 0, x, y, edgeSize);
        gradient.addColorStop(0, 'rgba(207, 238, 255, 0.14)');
        gradient.addColorStop(1, 'rgba(207, 238, 255, 0)');
        context.fillStyle = gradient;
        context.fillRect(x - edgeSize, y - edgeSize, edgeSize * 2, edgeSize * 2);
      };
      cornerGlow(0, 0);
      cornerGlow(width, 0);
      cornerGlow(0, height);
      cornerGlow(width, height);

      frostMarks.forEach(drawBranch);

      // Subtract from this frame's frost layer: the cursor leaves a clear path
      // that gradually closes as fresh frost returns on subsequent frames.
      context.globalCompositeOperation = 'destination-out';
      for (let index = trails.length - 1; index >= 0; index -= 1) {
        const age = now - trails[index].time;
        if (age >= TRAIL_LIFETIME) {
          trails.splice(index, 1);
          continue;
        }
        const strength = 1 - age / TRAIL_LIFETIME;
        const radius = 44 + strength * 24;
        const clear = context.createRadialGradient(trails[index].x, trails[index].y, 0, trails[index].x, trails[index].y, radius);
        clear.addColorStop(0, `rgba(0,0,0,${strength})`);
        clear.addColorStop(0.68, `rgba(0,0,0,${strength * 0.8})`);
        clear.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = clear;
        context.beginPath();
        context.arc(trails[index].x, trails[index].y, radius, 0, Math.PI * 2);
        context.fill();
      }
      context.globalCompositeOperation = 'source-over';

      if (!reducedMotion.matches) frame = window.requestAnimationFrame(draw);
    };

    resize();
    draw();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', addTrail, { passive: true });
    reducedMotion.addEventListener?.('change', onMotionPreferenceChange);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', addTrail);
      reducedMotion.removeEventListener?.('change', onMotionPreferenceChange);
    };
  }, []);

  return <canvas ref={canvasRef} className="dashboard-frost-canvas" aria-hidden="true" />;
}
