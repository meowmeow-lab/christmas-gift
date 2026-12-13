import React from 'react';
import {Easing, interpolate, random, spring, useCurrentFrame, useVideoConfig} from 'remotion';

export type EnvelopeProps = {
  to: string;
  body: string;
  from: string;
  hasPhotos: boolean;
};

const FPS = 30;
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.22, 0.8, 0.28, 1);
const easeOut = Easing.out(Easing.cubic);
const seg = (f: number, a: number, b: number, e: (n: number) => number = ease) =>
  interpolate(f, [a, b], [0, 1], {...CLAMP, easing: e});

const SERIF = '"Songti SC","Noto Serif CJK SC",STSong,SimSun,serif';

/* ── 时间轴（帧）── */
const T = {
  in: [0, 34],
  seal: [40, 62],
  flap: [54, 100],
  rise: [92, 146],
  exit: [134, 174],
  settle: [134, 186],
  text: 178,
};

export const envelopeLines = (body: string) => body.split(/\r?\n/).filter((l) => l.trim());

/* 估算一行文字折行后的视觉行数：中日韩字符按 1em，其余按 0.55em */
const emWidth = (s: string) => Array.from(s).reduce((n, ch) => n + (ch.charCodeAt(0) > 0x2e80 ? 1 : 0.55), 0);

export const envelopeMetrics = (W: number, body: string) => {
  const lines = envelopeLines(body);
  const base = Math.max(15, Math.min(29, W / 21));
  const pad = Math.round(base * 1.9);
  const lineH = base * 2.05;
  const paperW = Math.min(W - 36, 540);
  const avail = paperW - pad * 2;
  const visualLines = lines.reduce((n, l) => n + Math.max(1, Math.ceil((emWidth(l) * base) / avail)), 0);
  const paperH = Math.round(pad * 2 + base * 2.6 + base * 3.4 + visualLines * lineH + base * 3.2 + base * 3.6);
  const H = Math.max(Math.round(W * 0.92), paperH + 36);
  const textEnd = T.text + lines.length * 7 + 26;
  return {base, pad, lineH, paperH, H, duration: textEnd + 34};
};

export const EnvelopeComp: React.FC<EnvelopeProps> = ({to, body, from, hasPhotos}) => {
  const frame = useCurrentFrame();
  const {width: W} = useVideoConfig();
  const lines = envelopeLines(body);
  const {base, pad, lineH, paperH, H} = envelopeMetrics(W, body);

  /* ── 几何 ── */
  const paperW = Math.min(W - 36, 540);
  const paperX = (W - paperW) / 2;
  const paperY = 18;
  const envW = Math.min(W * 0.86, 470);
  const envH = Math.round(envW * 0.62);
  const envX = (W - envW) / 2;
  const envY = Math.min(H - envH - 14, Math.max(paperY + 30, H * 0.52 - envH / 2 + 26));
  const pocketEdge = envY + 18;                 // 信封口袋上沿：信纸从这里抽出来
  const sIn = (envW - 34) / paperW;             // 塞在信封里的缩放
  const yIn = envY + 22;
  const yOut = envY + 22 - envH * 0.6;

  /* ── 各段进度 ── */
  const kIn = spring({frame, fps: FPS, config: {damping: 15, mass: 0.9, stiffness: 90}});
  const kSeal = seg(frame, T.seal[0], T.seal[1], Easing.in(Easing.quad));
  const kFlap = seg(frame, T.flap[0], T.flap[1]);
  const kRise = seg(frame, T.rise[0], T.rise[1]);
  const kExit = seg(frame, T.exit[0], T.exit[1], easeOut);
  const kSettle = seg(frame, T.settle[0], T.settle[1]);
  const float = Math.sin(frame / 26) * 3;

  /* ── 信封整体 ── */
  const envOpacity = seg(frame, 0, 14) * (1 - kExit);
  const envScale = 0.86 + 0.14 * kIn - 0.1 * kExit;
  const envShiftY = (1 - kIn) * 70 + float * (1 - kExit) + kExit * 46;
  const envTilt = (1 - kIn) * 16;

  /* ── 信纸 ── */
  const paperVisible = frame >= T.rise[0];
  const riseY = interpolate(kRise, [0, 1], [yIn, yOut]);
  const paperY2 = interpolate(kSettle, [0, 1], [riseY, paperY]);
  const paperScale = interpolate(kSettle, [0, 1], [sIn, 1]);
  const clipBottom = (1 - kExit) * Math.max(0, H - pocketEdge);
  const paperLift = Math.sin(frame / 30) * 2.5 * kSettle;

  /* ── 文字 ── */
  const lineIn = (i: number) => seg(frame, T.text + i * 7, T.text + i * 7 + 20, easeOut);
  const sigIn = seg(frame, T.text + lines.length * 7 + 6, T.text + lines.length * 7 + 28, easeOut);
  const btnIn = seg(frame, T.text + lines.length * 7 + 20, T.text + lines.length * 7 + 42, easeOut);
  const uiIn = seg(frame, T.settle[1] - 20, T.settle[1] + 8, easeOut);

  /* ── 光扫 ── */
  const sweep = seg(frame, 26, 74, Easing.inOut(Easing.quad));

  const sparkles = Array.from({length: 16}, (_, i) => {
    const a = (i / 16) * Math.PI * 2 + random(`sa${i}`) * 0.5;
    const r = 60 + random(`sr${i}`) * 120;
    const p = seg(frame, T.seal[0] + 2, T.seal[0] + 34, Easing.out(Easing.quad));
    return {
      x: W / 2 + Math.cos(a) * r * p,
      y: envY + envH * 0.52 + Math.sin(a) * r * p * 0.8 + p * p * 30,
      s: (1 - p) * (0.5 + random(`ss${i}`)),
      o: (1 - p) * 0.9,
      rot: p * 90,
    };
  });

  const flapDeg = interpolate(kFlap, [0, 1], [0, 180]);
  const flapOpen = flapDeg > 90;

  return (
    <div style={{position: 'absolute', inset: 0, fontFamily: SERIF, color: '#3d2c2b'}}>
      {/* 信封 */}
      <div
        style={{
          position: 'absolute',
          left: envX,
          top: envY,
          width: envW,
          height: envH,
          opacity: envOpacity,
          transform: `perspective(1400px) translateY(${envShiftY}px) rotateX(${envTilt}deg) scale(${envScale})`,
          transformOrigin: '50% 60%',
        }}
      >
        {/* 落地阴影 */}
        <div
          style={{
            position: 'absolute',
            left: '8%',
            right: '8%',
            bottom: -34,
            height: 46,
            borderRadius: '50%',
            background: 'radial-gradient(ellipse at center, rgba(0,0,0,.55), rgba(0,0,0,0) 68%)',
            filter: 'blur(6px)',
          }}
        />
        {/* 内里 */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 14,
            background: 'linear-gradient(180deg,#b98d5c,#9c7245)',
            boxShadow: '0 26px 60px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,236,200,.18)',
          }}
        />
        {/* 口袋正面 */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 18,
            bottom: 0,
            borderRadius: '0 0 14px 14px',
            background: 'linear-gradient(165deg,#f8ead0 0%,#ecd5ab 46%,#dfc08e 100%)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,.55), inset 0 0 0 1px rgba(190,150,96,.35)',
            overflow: 'hidden',
          }}
        >
          {/* 折痕：两条对角线 */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(28deg, rgba(160,120,70,.20) 0%, rgba(160,120,70,0) 46%), linear-gradient(-28deg, rgba(160,120,70,.20) 0%, rgba(160,120,70,0) 46%)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              inset: 10,
              borderRadius: 9,
              border: '1px solid rgba(196,154,88,.45)',
            }}
          />
        </div>
        {/* 封盖：翻过 90° 之后露出内侧，颜色跟着换 */}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: envH * 0.62,
            transformOrigin: 'top center',
            transform: `rotateX(${flapDeg}deg)`,
            clipPath: 'polygon(0 0,100% 0,50% 100%)',
            background: flapOpen
              ? 'linear-gradient(0deg,#e6cba0,#cfa873)'
              : 'linear-gradient(180deg,#f8e9cb,#e2c695)',
            boxShadow: 'inset 0 -1px 0 rgba(255,255,255,.4)',
          }}
        />
        {/* 火漆印章 */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: envH * 0.62 - 26,
            width: 52,
            height: 52,
            marginLeft: -26,
            borderRadius: '50%',
            opacity: 1 - seg(frame, T.seal[0] + 6, T.seal[1]),
            transform: `translateY(${kSeal * 46}px) rotate(${kSeal * 40}deg) scale(${1 + kSeal * 0.25 - kSeal * kSeal * 0.9})`,
            background: 'radial-gradient(circle at 34% 28%,#c8404c,#8c2530 62%,#6a1a23 100%)',
            boxShadow: 'inset 0 0 0 3px rgba(255,214,170,.22), 0 6px 14px rgba(0,0,0,.45)',
            display: 'grid',
            placeItems: 'center',
            color: '#ffe2af',
            fontSize: 21,
          }}
        >
          ♥
        </div>
        {/* 光扫 */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 14,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              position: 'absolute',
              top: '-40%',
              bottom: '-40%',
              width: '46%',
              left: `${-60 + sweep * 180}%`,
              background:
                'linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,250,235,.5) 50%, rgba(255,255,255,0) 100%)',
              transform: 'skewX(-18deg)',
              opacity: Math.sin(sweep * Math.PI),
              mixBlendMode: 'overlay',
            }}
          />
        </div>
      </div>

      {/* 印章碎裂时溅出的金粉 */}
      {sparkles.map((s, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: s.x,
            top: s.y,
            width: 10,
            height: 10,
            marginLeft: -5,
            marginTop: -5,
            opacity: s.o,
            transform: `rotate(${s.rot}deg) scale(${s.s})`,
            background: 'radial-gradient(circle, #fff6d8 0%, #f3c969 45%, rgba(243,201,105,0) 72%)',
          }}
        />
      ))}

      {/* 信纸（先被口袋上沿裁掉，抽出后展开成整张信纸） */}
      <div style={{position: 'absolute', inset: 0, clipPath: `inset(0 0 ${clipBottom}px 0)`}}>
        <article
          style={{
            position: 'absolute',
            left: paperX,
            top: 0,
            width: paperW,
            height: paperH,
            boxSizing: 'border-box',
            padding: pad,
            borderRadius: 12,
            background:
              'radial-gradient(ellipse at 14% 8%, #fffdf6 0%, rgba(255,253,246,0) 58%), linear-gradient(158deg,#fbf2e1 0%,#f4e6cd 55%,#ecdcc0 100%)',
            boxShadow: '0 30px 64px rgba(0,0,0,.46), inset 0 0 0 1px rgba(185,151,105,.28)',
            transform: `translateY(${paperY2 + paperLift}px) scale(${paperScale})`,
            transformOrigin: 'top center',
            opacity: paperVisible ? 1 : 0,
          }}
        >
          {/* 内框线 + 四角圣诞金箔装饰角花 */}
          <div
            style={{
              position: 'absolute',
              inset: 13,
              borderRadius: 7,
              border: '1px solid rgba(185,151,105,.38)',
              pointerEvents: 'none',
            }}
          />
          <svg
            width={paperW}
            height={paperH}
            style={{position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.55 * kSettle}}
          >
            {/* 左上与右下金色雪花星芒角饰 */}
            <g stroke="#b88d52" strokeWidth={1.1} fill="none" strokeLinecap="round">
              <path d="M24 38 L24 24 L38 24" />
              <circle cx={29} cy={29} r={2} fill="#c69a5c" stroke="none" />
              <path d={`M${paperW - 24} ${paperH - 38} L${paperW - 24} ${paperH - 24} L${paperW - 38} ${paperH - 24}`} />
              <circle cx={paperW - 29} cy={paperH - 29} r={2} fill="#c69a5c" stroke="none" />
              <path d={`M24 ${paperH - 38} L24 ${paperH - 24} L38 ${paperH - 24}`} />
            </g>
          </svg>
          {/* 漂浮暖金微尘 */}
          {Array.from({length: 8}, (_, i) => {
            const mx = 14 + random(`mx${i}`) * 76;
            const my = 10 + random(`my${i}`) * 80;
            const drift = Math.sin(frame / 18 + i * 1.7) * 5;
            const op = (0.22 + 0.32 * (0.5 + 0.5 * Math.sin(frame / 14 + i * 2.3))) * kSettle;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: `${mx}%`,
                  top: `${my}%`,
                  width: 5,
                  height: 5,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, #fff8dc 0%, #e5b762 55%, rgba(229,183,98,0) 100%)',
                  opacity: op,
                  transform: `translateY(${drift}px)`,
                  pointerEvents: 'none',
                }}
              />
            );
          })}
          {/* 纸纹 */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 12,
              opacity: 0.35,
              mixBlendMode: 'multiply',
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(150,120,80,.05) 0px, rgba(150,120,80,.05) 1px, transparent 1px, transparent 3px)',
              pointerEvents: 'none',
            }}
          />
          {/* 关闭 */}
          <button
            type="button"
            data-action="close"
            aria-label="关闭信件"
            style={{
              position: 'absolute',
              right: 16,
              top: 14,
              width: 36,
              height: 36,
              borderRadius: '50%',
              border: '1px solid rgba(110,70,60,.45)',
              background: 'transparent',
              color: '#6d4640',
              fontSize: 18,
              lineHeight: 1,
              cursor: 'pointer',
              opacity: uiIn * 0.8,
            }}
          >
            ×
          </button>
          {/* 小印章 + 节日眉标 */}
          <div style={{display: 'flex', alignItems: 'center', gap: 12, marginBottom: base * 0.85, opacity: lineIn(-1), transform: `translateY(${(1 - lineIn(-1)) * 10}px)`}}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: 'radial-gradient(circle at 32% 29%,#b45e64,#6b3339 74%)',
                color: '#f7e0c2',
                display: 'grid',
                placeItems: 'center',
                fontSize: 17,
                boxShadow: 'inset 0 0 0 2px rgba(243,200,168,.35), 0 3px 10px rgba(107,51,57,.28)',
              }}
            >
              ✦
            </div>
            <span style={{fontSize: Math.max(10, base * 0.44), letterSpacing: '0.26em', color: '#9a7554', fontFamily: 'system-ui, sans-serif', textTransform: 'uppercase'}}>
              Merry Christmas · Winter Letter
            </span>
          </div>
          <h2
            style={{
              margin: `0 0 ${base * 0.9}px`,
              fontWeight: 400,
              fontSize: base * 1.55,
              letterSpacing: '0.12em',
              color: '#573239',
              opacity: lineIn(-1),
              transform: `translateY(${(1 - lineIn(-1)) * 10}px)`,
            }}
          >
            给 {to}
          </h2>
          <div style={{fontSize: base, lineHeight: `${lineH}px`}}>
            {lines.map((line, i) => {
              const k = lineIn(i);
              return (
                <p
                  key={i}
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    opacity: k,
                    transform: `translateY(${(1 - k) * 12}px)`,
                    filter: k < 1 ? `blur(${(1 - k) * 3}px)` : undefined,
                  }}
                >
                  {line}
                </p>
              );
            })}
          </div>
          <p
            style={{
              margin: `${base * 1.1}px 0 0`,
              textAlign: 'right',
              fontSize: base,
              color: '#783b43',
              opacity: sigIn,
              transform: `translateY(${(1 - sigIn) * 10}px)`,
            }}
          >
            —— {from}
          </p>
          {hasPhotos ? (
            <button
              type="button"
              data-action="photos"
              style={{
                marginTop: base * 1.4,
                minHeight: 40,
                padding: '8px 18px',
                borderRadius: 999,
                border: '1px solid #813f45',
                background: '#813f45',
                color: '#ffe9c4',
                fontFamily: 'inherit',
                fontSize: Math.max(13, base * 0.56),
                cursor: 'pointer',
                opacity: btnIn,
                transform: `translateY(${(1 - btnIn) * 10}px)`,
              }}
            >
              一起看看照片
            </button>
          ) : null}
        </article>
      </div>
    </div>
  );
};
