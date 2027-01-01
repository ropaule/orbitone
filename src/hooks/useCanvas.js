import { useEffect, useRef } from 'react';

// Runs draw(ctx, width, height, now) every frame on a canvas that stays sharp on any display.
export function useCanvas(draw) {
  const canvasRef = useRef(null);
  const drawRef = useRef(draw);
  useEffect(() => { drawRef.current = draw; });

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    let width = 0;
    let height = 0;

    const resize = new ResizeObserver(([entry]) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ({ width, height } = entry.contentRect);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    resize.observe(canvas);

    const frame = (now) => {
      if (width && height) {
        ctx.clearRect(0, 0, width, height);
        drawRef.current(ctx, width, height, now);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); resize.disconnect(); };
  }, []);

  return canvasRef;
}
