import React, { memo } from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

interface ParasolProps { size: number; c1: string; c2: string; n?: number; rotate?: number; hub?: boolean }

/** Parasol vu du ciel, signature visuelle de l'app. */
export const Parasol = memo(function Parasol({ size, c1, c2, n = 10, rotate = 0.15, hub = true }: ParasolProps) {
  const r = 44;
  const step = (2 * Math.PI) / n;
  const p = (a: number) => `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  const lobe = (r * Math.sin(step / 2) * 1.1).toFixed(2);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {Array.from({ length: n }, (_, i) => (
        <Path
          key={i}
          d={`M50 50L${p(rotate + i * step)}A${lobe} ${lobe} 0 0 1 ${p(rotate + (i + 1) * step)}Z`}
          fill={i % 2 ? c1 : c2}
        />
      ))}
      {hub && <Circle cx={50} cy={50} r={4} fill="#fff" />}
    </Svg>
  );
});
