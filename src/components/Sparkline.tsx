import { useId } from 'react';

export interface SparklineProps {
  data: number[];
  label: string;
  width?: number;
  height?: number;
  showArea?: boolean;
}

export function Sparkline({ data, label, width = 240, height = 64, showArea = false }: SparklineProps) {
  const id = useId();
  if (data.length === 0) return <span role="img" aria-label={`${label}：暂无数据`}>—</span>;

  const padding = 4;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;
  const points = data.map((value, index) => {
    const x = padding + (data.length === 1 ? usableWidth / 2 : (index / (data.length - 1)) * usableWidth);
    const y = padding + usableHeight - ((value - min) / range) * usableHeight;
    return [x, y] as const;
  });
  const line = points.map(([x, y]) => `${x},${y}`).join(' ');
  const area = `${padding},${height - padding} ${line} ${width - padding},${height - padding}`;

  return (
    <svg className="dg-sparkline" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-labelledby={id}>
      <title id={id}>{label}：最小值 {min}，最大值 {max}，共 {data.length} 个数据点</title>
      {showArea ? <polygon className="dg-sparkline__area" points={area} /> : null}
      <polyline className="dg-sparkline__line" points={line} />
    </svg>
  );
}
