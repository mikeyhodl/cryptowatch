import { useMemo } from "react";

interface LineChartProps {
  width: number;
  height: number;
  values: number[];
}

interface Point {
  x: number;
  y: number;
}

export default function LineChart({ width, height, values }: LineChartProps) {
  const getPoints = (w: number, h: number, vals: number[]): Point[] => {
    const min = vals.reduce((min, val) => (val < min ? val : min), vals[0]);
    const max = vals.reduce((max, val) => (val > max ? val : max), vals[0]);
    const len = vals.length;
    const half = h / 2;
    const range = max > min ? max - min : h;
    const gap = len > 1 ? w / (len - 1) : 1;
    const points: Point[] = [];

    for (let i = 0; i < len; ++i) {
      const d = vals[i];
      const val = 2 * ((d - min) / range - 0.5);
      const x = i * gap;
      const y = -val * half * 0.8 + half;
      points.push({ x, y });
    }
    return points;
  };

  const { chartPoints, cx, cy } = useMemo(() => {
    const data = getPoints(width, height, values);
    const last = data.length ? data[data.length - 1] : { x: 0, y: 0 };
    const list = data.map((d) => `${d.x - 10},${d.y}`);

    return {
      chartPoints: list.join(" "),
      cx: last.x - 5,
      cy: last.y,
    };
  }, [width, height, values]);

  const viewBox = `0 0 ${width} ${height}`;

  return (
    <svg viewBox={viewBox} xmlns="http://www.w3.org/2000/svg">
      <polyline
        className="color"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
        points={chartPoints}
      />
      <circle
        className="color"
        cx={cx}
        cy={cy}
        r="4"
        fill="#fff"
        stroke="none"
      />
    </svg>
  );
}
