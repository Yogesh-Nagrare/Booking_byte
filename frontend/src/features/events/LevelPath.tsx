import { useState } from 'react';

interface Day {
  title: string;
  note: string;
  imageUrl: string | null;
}

const W = 560;
const STEP = 160;
const TOP = 100;
const BOTTOM = 120;
const LEFT_X = 150;
const RIGHT_X = 410;
const INK = '#1f1c1b';

function Cloud({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="#fffdf6" opacity="0.95" stroke={INK} strokeWidth="1.5">
      <ellipse cx="0" cy="0" rx="30" ry="12" />
      <ellipse cx="-14" cy="-8" rx="16" ry="11" />
      <ellipse cx="12" cy="-10" rx="20" ry="13" />
    </g>
  );
}

function Tree({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} strokeWidth="2">
      <rect x="-4" y="8" width="8" height="16" fill="#9a7650" />
      <circle cx="0" cy="-2" r="19" fill="#8fb36b" />
      <circle cx="-6" cy="-8" r="6" fill="#a9c987" stroke="none" />
    </g>
  );
}

export function LevelPath({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const last = days.length - 1;
  const height = TOP + BOTTOM + last * STEP;
  const points = days.map((_, i) => ({ x: i % 2 === 0 ? LEFT_X : RIGHT_X, y: height - BOTTOM - i * STEP }));

  const road = points.reduce((d, p, i) => {
    if (i === 0) return `M ${p.x} ${height} L ${p.x} ${p.y}`;
    const prev = points[i - 1]!;
    return `${d} C ${prev.x} ${prev.y - STEP * 0.5}, ${p.x} ${p.y + STEP * 0.5}, ${p.x} ${p.y}`;
  }, '');

  const clouds = Array.from({ length: Math.ceil(days.length / 2) + 1 }, (_, k) => ({
    x: k % 2 === 0 ? 95 : 455,
    y: 34 + k * STEP * 1.25,
  })).filter((c) => c.y < height - 170);

  const trees = points.slice(0, -1).map((p, i) => ({
    x: i % 2 === 0 ? 40 : W - 40,
    y: (p.y + points[i + 1]!.y) / 2,
  }));

  return (
    <div className="map">
      <div className="map__board" style={{ aspectRatio: `${W} / ${height}` }}>
        <svg className="map__scene" viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="lvl-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fdf1d2" />
              <stop offset="1" stopColor="#e1ebc4" />
            </linearGradient>
          </defs>
          <rect width={W} height={height} fill="url(#lvl-sky)" />
          {clouds.map((c, i) => (
            <Cloud key={i} x={c.x} y={c.y} />
          ))}
          <path
            d={`M0 ${height} L0 ${height - 60} Q ${W * 0.25} ${height - 105} ${W * 0.5} ${height - 62} T ${W} ${height - 66} L ${W} ${height} Z`}
            fill="#c9dba4"
            stroke={INK}
            strokeWidth="2"
          />
          {trees.map((t, i) => (
            <Tree key={i} x={t.x} y={t.y} />
          ))}
          <path d={road} fill="none" stroke={INK} strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
          <path d={road} fill="none" stroke="#fbf5e8" strokeWidth="25" strokeLinecap="round" strokeLinejoin="round" />
          <path d={road} fill="none" stroke="#d84b30" strokeWidth="5" strokeDasharray="9 15" strokeLinecap="round" />
          <g transform={`translate(${points[0]!.x} ${height - 30})`}>
            <rect x="-34" y="-13" width="68" height="26" rx="6" fill="#fbf5e8" stroke={INK} strokeWidth="2" />
            <text textAnchor="middle" y="5" fontFamily="'Courier Prime', 'Courier New', monospace" fontWeight="700" fontSize="14" fill={INK}>
              START
            </text>
          </g>
        </svg>

        {days.map((day, i) => {
          const p = points[i]!;
          const isActive = active === i;
          const isFinal = i === last && days.length > 1;
          const onLeft = i % 2 === 0;
          const cardLeft = onLeft ? p.x + 56 : 16;
          const cardWidth = onLeft ? W - (p.x + 56) - 16 : p.x - 56 - 16;
          const top = `${(p.y / height) * 100}%`;
          const show = () => setActive(i);
          const hide = () => setActive((current) => (current === i ? null : current));

          return (
            <div key={i}>
              <div className="lvl" style={{ left: `${(p.x / W) * 100}%`, top, zIndex: isActive ? 20 : 3 }}>
                <span className="lstars" aria-hidden="true">
                  ★★★
                </span>
                <button
                  type="button"
                  className={`lnode ${isFinal ? 'lnode--final' : ''} ${isActive ? 'lnode--active' : ''}`}
                  aria-label={`Day ${i + 1}: ${day.title}`}
                  aria-expanded={isActive}
                  onMouseEnter={show}
                  onMouseLeave={hide}
                  onFocus={show}
                  onBlur={hide}
                  onClick={() => setActive(isActive ? null : i)}
                >
                  {i + 1}
                </button>
              </div>

              <div
                className={`lcard ${isActive ? 'lcard--active' : ''}`}
                style={{ left: `${(cardLeft / W) * 100}%`, width: `${(cardWidth / W) * 100}%`, top, zIndex: isActive ? 20 : 2 }}
                onMouseEnter={show}
                onMouseLeave={hide}
                onClick={() => setActive(isActive ? null : i)}
              >
                <span className="lcard__day">Day {i + 1}</span>
                <strong className="lcard__title">{day.title}</strong>
                {day.note && <p className="lcard__note">{day.note}</p>}
                {day.imageUrl && (
                  <>
                    {!isActive && <span className="lcard__hint">▸ photo</span>}
                    <div className="lcard__photo">
                      <div>
                        <img src={day.imageUrl} alt={day.title} loading="lazy" />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}