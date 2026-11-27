import { useThemeColors } from '@x10/shared/ui';

import { controlAchievedShare, type PostureSummary, type RegressionFlag } from '../domain/rules';
import type { Control, ControlDomain } from '../model';

export type FortLens = 'coverage' | 'exposure' | 'effort' | 'sprint' | 'owner';

export interface BastionPlanProps {
  domains: ControlDomain[];
  controls: Control[];
  posture: PostureSummary;
  regressions: RegressionFlag[];
  lens: FortLens;
  focusedDomainId: string | null;
  onSelectDomain: (domainId: string | null) => void;
}

export function BastionPlanSvg({
  domains,
  controls,
  posture,
  regressions,
  lens,
  focusedDomainId,
  onSelectDomain,
}: BastionPlanProps) {
  const colors = useThemeColors();
  const isDark = colors.dark;

  const cx = 440;
  const cy = 262;
  const outerR = 178;
  const innerR = 96;
  const moatR = 224;

  const weakestPct = posture.weakest?.pct ?? 0;
  const targetPct = posture.targetPct;
  const regDomainIds = new Set(regressions.map((r) => r.domainId));

  const bgTop = isDark ? '#10141a' : '#eef1f5';
  const bgBot = isDark ? '#0b0e13' : '#e2e7ef';
  const moatFill = isDark ? '#162636' : '#b7cde0';
  const stoneFill = isDark ? '#2c333d' : '#cfd5de';
  const stoneStroke = isDark ? '#64748b' : '#475569';
  const textMain = isDark ? '#eef2f6' : '#1e293b';
  const textMuted = isDark ? '#94a3b8' : '#475569';
  const scaffoldColor = '#d99b43';

  // Build 12-point star fort polygon (6 bastions + 6 re-entrant angles)
  const starPoints: string[] = [];
  for (let i = 0; i < 6; i++) {
    const aOuter = (i * 60 - 90) * (Math.PI / 180);
    const aInner = (i * 60 - 60) * (Math.PI / 180);
    starPoints.push(`${(cx + Math.cos(aOuter) * outerR).toFixed(1)},${(cy + Math.sin(aOuter) * outerR).toFixed(1)}`);
    starPoints.push(`${(cx + Math.cos(aInner) * innerR).toFixed(1)},${(cy + Math.sin(aInner) * innerR).toFixed(1)}`);
  }

  return (
    <div
      className="flex h-full w-[calc(100%-var(--side-w,0px))] items-center justify-center p-2 sm:p-4"
      data-testid="bastion-stage"
    >
      <div className="aspect-[960/520] max-h-full w-full max-w-[980px] overflow-hidden rounded-2xl border border-line/60 shadow-lg">
        <svg
          viewBox="0 0 960 520"
          className="h-full w-full select-none"
          role="img"
          aria-label="Top-down six-point star fort showing six security control bastions, stone masonry blocks, scaffolding, and moat water gauge"
        >
          <defs>
            <linearGradient id="sf-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={bgTop} />
              <stop offset="100%" stopColor={bgBot} />
            </linearGradient>
            <filter id="sf-shadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="8" dy="10" stdDeviation="6" floodColor="#000000" floodOpacity={isDark ? 0.55 : 0.22} />
            </filter>
          </defs>

          <rect x="0" y="0" width="960" height="520" fill="url(#sf-bg)" />

          {/* Moat water ring */}
          <circle
            cx={cx}
            cy={cy}
            r={moatR}
            fill={moatFill}
            stroke={isDark ? '#334e68' : '#7ea2c2'}
            strokeWidth="2.5"
            opacity={0.85}
          />
          <circle
            cx={cx}
            cy={cy}
            r={moatR - 12}
            fill="none"
            stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.45)'}
            strokeWidth="1"
            strokeDasharray="6 6"
          />

          {/* Main star fort stone glacis with low-sun shadow */}
          <polygon
            points={starPoints.join(' ')}
            fill={stoneFill}
            stroke={stoneStroke}
            strokeWidth="2.5"
            filter="url(#sf-shadow)"
          />

          {/* Inner courtyard keep */}
          <circle
            cx={cx}
            cy={cy}
            r={58}
            fill={isDark ? '#1e242c' : '#e2e8f0'}
            stroke={stoneStroke}
            strokeWidth="2"
          />
          <text x={cx} y={cy - 10} textAnchor="middle" fontSize="10.5" fontWeight="600" fill={textMuted}>
            WEAKEST BASTION
          </text>
          <text
            x={cx}
            y={cy + 14}
            textAnchor="middle"
            fontSize="24"
            fontWeight="700"
            fontFamily="monospace"
            fill={weakestPct < 50 ? '#dc5242' : textMain}
          >
            {Math.round(weakestPct)}%
          </text>
          <text x={cx} y={cy + 30} textAnchor="middle" fontSize="10" fill={textMuted}>
            Mean {Math.round(posture.meanPct)}% · Target {targetPct}%
          </text>

          {/* Six bastions with stone masonry courses (one block per control) */}
          {domains.slice(0, 6).map((dom, idx) => {
            const angleDeg = idx * 60 - 90;
            const angleRad = (angleDeg * Math.PI) / 180;
            const bx = cx + Math.cos(angleRad) * 144;
            const by = cy + Math.sin(angleRad) * 144;
            const domScore = posture.domains.find((d) => d.domainId === dom.id);
            const domControls = controls.filter((c) => c.domainId === dom.id);
            const isFocused = focusedDomainId === dom.id;
            const hasReg = regDomainIds.has(dom.id);

            // Label position outside moat
            const lx = cx + Math.cos(angleRad) * (moatR + 28);
            const ly = cy + Math.sin(angleRad) * (moatR + 22);
            const anchor = Math.cos(angleRad) > 0.25 ? 'start' : Math.cos(angleRad) < -0.25 ? 'end' : 'middle';

            return (
              <g
                key={dom.id}
                onClick={() => onSelectDomain(isFocused ? null : dom.id)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${dom.name}: ${domScore?.pct ?? 0}%`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDomain(isFocused ? null : dom.id);
                  }
                }}
              >
                {/* Bastion highlight ring */}
                {isFocused && (
                  <circle
                    cx={bx}
                    cy={by}
                    r={42}
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="2.5"
                    strokeDasharray="4 3"
                  />
                )}

                {/* Masonry course of blocks (one per control, width proportional to maxPoints) */}
                <g transform={`translate(${bx - 42}, ${by - 18})`}>
                  {domControls.map((c, ci) => {
                    const row = Math.floor(ci / 4);
                    const col = ci % 4;
                    const share = controlAchievedShare(c);
                    const blockW = Math.max(14, Math.min(22, Math.round(c.maxPoints * 1.05)));
                    const xPos = col * 21;
                    const yPos = row * 19;
                    const solidW = Math.round(blockW * share);
                    const gapW = blockW - solidW;
                    const glowOpacity = Math.min(0.95, 0.2 + c.exposure * 0.16);
                    const dim =
                      (lens === 'sprint' && c.status !== 'in_sprint') ||
                      (lens === 'exposure' && c.exposure < 4) ||
                      (lens === 'effort' && c.effortHours > 8);

                    return (
                      <g key={c.id} opacity={dim ? 0.28 : 1} data-control-code={c.code} data-achieved={share}>
                        {/* Gap with red exposure glow */}
                        {gapW > 0 && (
                          <rect
                            x={xPos + solidW}
                            y={yPos}
                            width={gapW}
                            height={14}
                            rx={2}
                            fill="#dc5242"
                            opacity={glowOpacity}
                          />
                        )}
                        {/* Solid stone achieved share */}
                        {solidW > 0 && (
                          <rect
                            x={xPos}
                            y={yPos}
                            width={solidW}
                            height={14}
                            rx={2}
                            fill={isDark ? '#64748b' : '#475569'}
                            stroke={isDark ? '#94a3b8' : '#334155'}
                            strokeWidth="0.8"
                          />
                        )}
                        {/* Timber scaffolding for controls in current sprint */}
                        {c.status === 'in_sprint' && (
                          <rect
                            x={xPos - 1}
                            y={yPos - 1}
                            width={blockW + 2}
                            height={16}
                            rx={2}
                            fill="none"
                            stroke={scaffoldColor}
                            strokeWidth="1.6"
                            strokeDasharray="3 2"
                          />
                        )}
                      </g>
                    );
                  })}
                </g>

                {/* Bastion name & score */}
                <text x={lx} y={ly - 4} textAnchor={anchor} fontSize="11.5" fontWeight="600" fill={textMain}>
                  {dom.name}
                </text>
                <text
                  x={lx}
                  y={ly + 11}
                  textAnchor={anchor}
                  fontSize="10.5"
                  fontFamily="monospace"
                  fill={domScore?.underFloor || hasReg ? '#dc5242' : textMuted}
                >
                  {domScore?.pct ?? 0}%{domScore?.underFloor ? ' · <50% FLOOR' : ''}
                  {hasReg ? ' · REGRESSION' : ''}
                </text>
              </g>
            );
          })}

          {/* Moat water-level gauge (right column) */}
          <g transform="translate(808, 108)">
            <text x="52" y="-14" textAnchor="middle" fontSize="12.5" fontWeight="600" fill={textMain}>
              Moat gauge
            </text>
            <text x="52" y="0" textAnchor="middle" fontSize="10" fill={textMuted}>
              Weakest vs target
            </text>
            <rect
              x="28"
              y="16"
              width="48"
              height="270"
              rx="10"
              fill={isDark ? '#131b24' : '#f8fafc'}
              stroke={stoneStroke}
              strokeWidth="2"
            />
            {/* Water level */}
            <rect
              x="32"
              y={16 + 266 * (1 - Math.min(1, weakestPct / 100))}
              width="40"
              height={Math.max(6, 266 * Math.min(1, weakestPct / 100))}
              rx="6"
              fill={weakestPct < 50 ? '#c9563c' : '#4a86b8'}
              opacity={0.85}
            />
            {/* Target line */}
            <line
              x1="14"
              y1={16 + 266 * (1 - targetPct / 100)}
              x2="90"
              y2={16 + 266 * (1 - targetPct / 100)}
              stroke="#d99b43"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
            {/* 50% floor line */}
            <line
              x1="14"
              y1={16 + 266 * 0.5}
              x2="90"
              y2={16 + 266 * 0.5}
              stroke="#dc5242"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <text x="52" y="308" textAnchor="middle" fontSize="12" fontWeight="700" fontFamily="monospace" fill={textMain}>
              {Math.round(weakestPct)}% / {targetPct}%
            </text>
            <text x="52" y="324" textAnchor="middle" fontSize="10" fill={textMuted}>
              Floor: 50%
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
}
