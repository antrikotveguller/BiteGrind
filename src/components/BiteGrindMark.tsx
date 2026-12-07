interface BiteGrindMarkProps {
  size?: number;
  variant?: 'splash' | 'header';
  animated?: boolean;
  className?: string;
}

/**
 * Crisp 32x32 pixel-grid SVG gear emblem with a bitten, pixel-shattered right edge
 * and Bayer-style dithered shading inside the rim and teeth.
 */
export function BiteGrindMark({
  size = 20,
  variant = 'header',
  animated = false,
  className = '',
}: BiteGrindMarkProps) {
  const boneFill = 'var(--text-primary)';
  const shadeFill = variant === 'splash' ? 'var(--text-secondary)' : 'var(--text-muted)';
  const accentCrumb = 'var(--accent)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={className}
    >
      {/* Core Gear Body (with bitten right edge cutout around x>=20, y=10..22) */}
      <g className={animated ? 'anim-bg-gear-settle' : undefined}>
        {/* Main outer ring + transparent evenodd axle cutout */}
        <path
          fill={boneFill}
          fillRule="evenodd"
          d={[
            'M9,7 H20 V9 H22 V10 H19 V12 H18 V14 H17 V18 H18 V20 H19 V22 H22 V23 H20 V25 H9 V23 H7 V20 H6 V12 H7 V9 H9 Z',
            'M12,12 H16 V13 H17 V19 H16 V20 H12 V19 H11 V18 H10 V14 H11 V13 H12 Z',
          ].join(' ')}
        />

        {/* Cardinal & diagonal gear teeth (snapping in on splash) */}
        <g className={animated ? 'anim-bg-snap-nw' : undefined}>
          {/* Top tooth */}
          <rect x="12" y="3" width="5" height="4" fill={boneFill} />
          {/* Top-left diagonal tooth */}
          <rect x="6" y="5" width="3" height="3" fill={boneFill} />
          <rect x="5" y="6" width="3" height="3" fill={boneFill} />
          {/* Left tooth */}
          <rect x="2" y="13" width="4" height="6" fill={boneFill} />
        </g>

        <g className={animated ? 'anim-bg-snap-ne' : undefined}>
          {/* Top-right diagonal tooth (partially chipped near bite) */}
          <rect x="20" y="5" width="3" height="3" fill={boneFill} />
          <rect x="21" y="7" width="3" height="2" fill={boneFill} />
        </g>

        <g className={animated ? 'anim-bg-snap-sw' : undefined}>
          {/* Bottom-left diagonal tooth */}
          <rect x="5" y="23" width="3" height="3" fill={boneFill} />
          <rect x="6" y="24" width="3" height="3" fill={boneFill} />
          {/* Bottom tooth */}
          <rect x="12" y="25" width="5" height="4" fill={boneFill} />
          {/* Bottom-right diagonal tooth (chipped bottom edge) */}
          <rect x="20" y="24" width="3" height="3" fill={boneFill} />
        </g>

        {/* Bayer-style dithered inner rim & tooth shading */}
        <g fill={shadeFill}>
          {/* Top tooth dither */}
          <rect x="12" y="4" width="1" height="1" />
          <rect x="14" y="4" width="1" height="1" />
          <rect x="16" y="4" width="1" height="1" />
          <rect x="13" y="5" width="1" height="1" />
          <rect x="15" y="5" width="1" height="1" />
          {/* Left tooth dither */}
          <rect x="3" y="14" width="1" height="1" />
          <rect x="4" y="15" width="1" height="1" />
          <rect x="3" y="16" width="1" height="1" />
          <rect x="4" y="17" width="1" height="1" />
          {/* Bottom tooth dither */}
          <rect x="13" y="26" width="1" height="1" />
          <rect x="15" y="26" width="1" height="1" />
          <rect x="12" y="27" width="1" height="1" />
          <rect x="14" y="27" width="1" height="1" />
          <rect x="16" y="27" width="1" height="1" />
          {/* Inner gear rim checkerboard shadow */}
          <rect x="9" y="9" width="1" height="1" />
          <rect x="11" y="9" width="1" height="1" />
          <rect x="18" y="9" width="1" height="1" />
          <rect x="8" y="11" width="1" height="1" />
          <rect x="8" y="15" width="1" height="1" />
          <rect x="8" y="19" width="1" height="1" />
          <rect x="9" y="21" width="1" height="1" />
          <rect x="11" y="22" width="1" height="1" />
          <rect x="15" y="22" width="1" height="1" />
          <rect x="18" y="22" width="1" height="1" />
          <rect x="16" y="11" width="1" height="1" />
          <rect x="16" y="20" width="1" height="1" />
        </g>
      </g>

      {/* Pixel-shattered right-side bite crumbs / detached shards */}
      <g className={animated ? 'anim-bg-snap-bite' : undefined}>
        <rect x="24" y="10" width="2" height="2" fill={accentCrumb} />
        <rect x="27" y="12" width="2" height="2" fill={shadeFill} />
        <rect x="23" y="14" width="2" height="2" fill={accentCrumb} />
        <rect x="28" y="15" width="2" height="2" fill={accentCrumb} />
        <rect x="25" y="17" width="2" height="2" fill={shadeFill} />
        <rect x="23" y="19" width="2" height="2" fill={accentCrumb} />
        <rect x="27" y="20" width="2" height="2" fill={accentCrumb} />
        <rect x="25" y="23" width="1" height="1" fill={shadeFill} />
      </g>
    </svg>
  );
}
