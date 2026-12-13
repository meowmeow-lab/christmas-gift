import React from 'react';
import {Easing, interpolate, random, spring, useCurrentFrame} from 'remotion';

export type FilmProps = {src: string; index: number};

export const FILM_W = 320;
export const FILM_H = 500;

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const easeOut = Easing.out(Easing.cubic);
const seg = (f: number, a: number, b: number, e: (n: number) => number = easeOut) =>
  interpolate(f, [a, b], [0, 1], {...CLAMP, easing: e});

/* 版面：35mm 竖向片条，一格画面，两侧各 8 个齿孔；上方留一段挂绳 */
const BODY = {x: 10, y: 112, w: 300, h: 372, r: 9};
const HOLE = {w: 20, h: 14, r: 3.5, n: 8, out: 8};
const PHOTO = {w: 190, h: 285, x: 65, y: 155.5, r: 4};
const AMBER = '#e9a44c';

const GRAIN =
  'url("data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="180" height="180" filter="url(#n)" opacity="0.55"/></svg>'
  ) +
  '")';

const holeY = (i: number) => BODY.y + (BODY.h / HOLE.n - HOLE.h) / 2 + i * (BODY.h / HOLE.n);

export const FilmStrip: React.FC<FilmProps> = ({src, index}) => {
  const frame = useCurrentFrame();

  /* 入场：显影 + 轻微摆动 + 一道光扫 */
  const kIn = spring({frame, fps: 30, config: {damping: 14, mass: 0.7, stiffness: 120}});
  const kDevelop = seg(frame, 2, 30);
  const sweep = seg(frame, 8, 40, Easing.inOut(Easing.quad));
  const swing = (1 - kIn) * -7 + Math.sin(frame / 9) * 0.6 * (1 - seg(frame, 20, 44));

  const brightness = interpolate(kDevelop, [0, 1], [0.25, 1.03]);
  const saturate = interpolate(kDevelop, [0, 1], [0, 0.86]);
  const sepia = interpolate(kDevelop, [0, 1], [1, 0.3]);
  const blur = interpolate(kDevelop, [0, 1], [7, 0]);
  const contrast = interpolate(kDevelop, [0, 1], [0.8, 1.06]);

  const frameNo = `${String(index + 1).padStart(2, '0')}A`;
  const scratchX = 70 + random(`sc${index}`) * 180;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        opacity: seg(frame, 0, 8),
        transform: `rotate(${swing}deg) scale(${0.9 + 0.1 * kIn})`,
        transformOrigin: '50% 0%',
      }}
    >
      {/* 挂绳与夹子 */}
      <svg width={FILM_W} height={FILM_H} style={{position: 'absolute', inset: 0}}>
        <defs>
          <linearGradient id="thread" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#a8813f" />
            <stop offset="0.5" stopColor="#f5dc9a" />
            <stop offset="1" stopColor="#a8813f" />
          </linearGradient>
          <linearGradient id="base" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#231a14" stopOpacity="0.96" />
            <stop offset="0.5" stopColor="#16100c" stopOpacity="0.94" />
            <stop offset="1" stopColor="#1e1611" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0.03" />
            <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.09" />
          </linearGradient>
        </defs>
        <line x1={FILM_W / 2} y1={0} x2={FILM_W / 2} y2={BODY.y + 6} stroke="url(#thread)" strokeWidth={3} strokeLinecap="round" />
        <circle cx={FILM_W / 2} cy={7} r={4.5} fill="#f1d48c" stroke="#a8813f" strokeWidth={1} />
        <rect x={FILM_W / 2 - 19} y={BODY.y - 12} width={38} height={20} rx={5} fill="#e0b85c" />
        <rect x={FILM_W / 2 - 19} y={BODY.y - 3} width={38} height={3} fill="#fff4d4" opacity={0.85} />

        {/* 片基 + 齿孔（evenodd 真正挖空，树的光会透出来） */}
        <path
          fillRule="evenodd"
          fill="url(#base)"
          d={[
            `M${BODY.x + BODY.r},${BODY.y} h${BODY.w - BODY.r * 2} a${BODY.r},${BODY.r} 0 0 1 ${BODY.r},${BODY.r} v${BODY.h - BODY.r * 2} a${BODY.r},${BODY.r} 0 0 1 -${BODY.r},${BODY.r} h-${BODY.w - BODY.r * 2} a${BODY.r},${BODY.r} 0 0 1 -${BODY.r},-${BODY.r} v-${BODY.h - BODY.r * 2} a${BODY.r},${BODY.r} 0 0 1 ${BODY.r},-${BODY.r} Z`,
            ...Array.from({length: HOLE.n}, (_, i) => {
              const y = holeY(i);
              const l = BODY.x + HOLE.out;
              const r = BODY.x + BODY.w - HOLE.out - HOLE.w;
              return (
                `M${l + HOLE.r},${y} h${HOLE.w - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 ${HOLE.r},${HOLE.r} v${HOLE.h - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 -${HOLE.r},${HOLE.r} h-${HOLE.w - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 -${HOLE.r},-${HOLE.r} v-${HOLE.h - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 ${HOLE.r},-${HOLE.r} Z` +
                `M${r + HOLE.r},${y} h${HOLE.w - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 ${HOLE.r},${HOLE.r} v${HOLE.h - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 -${HOLE.r},${HOLE.r} h-${HOLE.w - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 -${HOLE.r},-${HOLE.r} v-${HOLE.h - HOLE.r * 2} a${HOLE.r},${HOLE.r} 0 0 1 ${HOLE.r},-${HOLE.r} Z`
              );
            }),
          ].join(' ')}
        />
        {/* 齿孔内缘高光 + 片基描边 */}
        {Array.from({length: HOLE.n}, (_, i) => {
          const y = holeY(i);
          const l = BODY.x + HOLE.out;
          const r = BODY.x + BODY.w - HOLE.out - HOLE.w;
          return (
            <g key={i} fill="none" stroke="rgba(255,232,190,.34)" strokeWidth={1.1}>
              <rect x={l} y={y} width={HOLE.w} height={HOLE.h} rx={HOLE.r} />
              <rect x={r} y={y} width={HOLE.w} height={HOLE.h} rx={HOLE.r} />
            </g>
          );
        })}
        <rect x={BODY.x + 0.75} y={BODY.y + 0.75} width={BODY.w - 1.5} height={BODY.h - 1.5} rx={BODY.r} fill="none" stroke="rgba(255,232,190,.36)" strokeWidth={1.5} />
        {/* 片门 */}
        <rect x={PHOTO.x} y={PHOTO.y} width={PHOTO.w} height={PHOTO.h} rx={PHOTO.r} fill="#0b0806" />

        {/* 片边码：左厂标，右帧号 */}
        <g fill={AMBER} fontFamily="ui-monospace,Menlo,Consolas,monospace" fontSize={10.5} fontWeight={600} letterSpacing="0.08em" opacity={0.92}>
          <text transform={`translate(${BODY.x + HOLE.out + HOLE.w + 15}, ${BODY.y + BODY.h - 22}) rotate(-90)`}>
            35mm · DEC 25 · WINTER MEMORY
          </text>
          <text transform={`translate(${BODY.x + BODY.w - HOLE.out - HOLE.w - 8}, ${BODY.y + 26}) rotate(-90)`}>
            {frameNo}
          </text>
          <text transform={`translate(${BODY.x + BODY.w - HOLE.out - HOLE.w - 8}, ${BODY.y + 74}) rotate(-90)`}>
            ▸ {String(index + 1).padStart(2, '0')}
          </text>
        </g>
        {/* 片基光泽 */}
        <rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={BODY.r} fill="url(#sheen)" />
      </svg>

      {/* 画面 */}
      <div
        style={{
          position: 'absolute',
          left: PHOTO.x,
          top: PHOTO.y,
          width: PHOTO.w,
          height: PHOTO.h,
          borderRadius: PHOTO.r,
          overflow: 'hidden',
          boxShadow: 'inset 0 0 0 1px rgba(255,232,190,.28)',
        }}
      >
        <img
          src={src}
          alt=""
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            filter: `brightness(${brightness}) contrast(${contrast}) saturate(${saturate}) sepia(${sepia}) blur(${blur}px)`,
            transform: `scale(${1.06 - 0.06 * kDevelop})`,
          }}
        />
        {/* 暖调褪色 */}
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(255,196,128,.16), rgba(120,60,40,.14))', mixBlendMode: 'soft-light'}} />
        {/* 暗角 */}
        <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,.42) 100%)'}} />
        {/* 颗粒 */}
        <div
          style={{
            position: 'absolute',
            inset: -20,
            backgroundImage: GRAIN,
            backgroundSize: '180px 180px',
            opacity: 0.22,
            mixBlendMode: 'overlay',
            transform: `translate(${Math.floor(random(`gx${index}`) * 40)}px, ${Math.floor(frame / 2) % 40}px)`,
          }}
        />
        {/* 划痕 */}
        <div
          style={{
            position: 'absolute',
            left: scratchX - PHOTO.x,
            top: 0,
            bottom: 0,
            width: 1,
            background: 'rgba(255,244,220,.22)',
            opacity: 0.5 + 0.5 * Math.sin(frame / 3),
          }}
        />
      </div>

      {/* 光扫 */}
      <div style={{position: 'absolute', left: BODY.x, top: BODY.y, width: BODY.w, height: BODY.h, borderRadius: BODY.r, overflow: 'hidden', pointerEvents: 'none'}}>
        <div
          style={{
            position: 'absolute',
            top: '-30%',
            bottom: '-30%',
            width: '40%',
            left: `${-50 + sweep * 170}%`,
            background: 'linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,246,224,.34) 50%, rgba(255,255,255,0) 100%)',
            transform: 'skewX(-16deg)',
            opacity: Math.sin(sweep * Math.PI),
          }}
        />
      </div>
    </div>
  );
};
