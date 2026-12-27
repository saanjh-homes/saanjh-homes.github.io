type P = [number, number];

/** One lightning bolt, new every time. Red = the bright core, green = the glow around it. */
export function drawBolt(ctx: CanvasRenderingContext2D) {
  const { width: w, height: h } = ctx.canvas;
  const jag = (a: P, b: P, rough: number, depth: number): P[] => {
    let pts: P[] = [a, b];
    for (let k = 0; k < depth; k++) {
      const next: P[] = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const [p, q] = [pts[i - 1], pts[i]];
        const r = (Math.random() + Math.random() + Math.random() - 1.5) * rough * 0.93 ** k;
        next.push([(p[0] + q[0]) / 2 - (q[1] - p[1]) * r, (p[1] + q[1]) / 2 + (q[0] - p[0]) * r], q);
      }
      pts = next;
    }
    return pts;
  };
  const stroke = (pts: P[], width: number, color: string, blur: number) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.shadowBlur = blur;
    ctx.shadowColor = color;
    ctx.stroke();
  };
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  const main = jag([w * (0.35 + Math.random() * 0.3), 0], [w * (0.35 + Math.random() * 0.3), h], 0.34, 8);
  const arms: { pts: P[]; k: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const n = Math.floor(18 + Math.random() * main.length * 0.6);
    const [x, y] = main[n];
    const side = Math.random() < 0.5 ? -1 : 1;
    const len = h * (0.10 + Math.random() * 0.2) * (1 - n / main.length / 1.4);
    const an = 0.35 + Math.random() * 0.7;
    arms.push({ pts: jag([x, y], [x + side * Math.sin(an) * len, y + Math.cos(an) * len], 0.36, 6), k: 0.35 + Math.random() * 0.4 });
  }
  for (const { pts, k } of arms) {
    stroke(pts, 1.6, `rgb(${Math.round(255 * k)},0,0)`, 2);
    stroke(pts, 3, `rgb(0,${Math.round(110 * k)},0)`, 14);
  }
  stroke(main, 3.2, "rgb(255,0,0)", 3);
  stroke(main, 6, "rgb(0,120,0)", 18);
  stroke(main, 10, "rgb(0,70,0)", 46);
}
