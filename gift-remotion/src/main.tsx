import React, {useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {Player, type PlayerRef} from '@remotion/player';
import {EnvelopeComp, envelopeMetrics, type EnvelopeProps} from './Envelope';
import {FilmStrip, FILM_H, FILM_W} from './FilmStrip';

/* ── 信封：Remotion Player 实时播放，文字由 props 传入 ── */
function EnvelopePlayer({
  props,
  frame,
  W,
  playerRef,
  onEnded,
  skip,
}: {
  props: EnvelopeProps;
  frame?: number;
  W: number;
  playerRef?: React.RefObject<PlayerRef>;
  onEnded?: () => void;
  skip?: boolean;
}) {
  const inner = React.useRef<PlayerRef>(null);
  const ref = playerRef ?? inner;
  const m = envelopeMetrics(W, props.body);
  const ended = React.useRef(false);
  /* skip：已经看过一遍（比如刷新了页面），直接停在末帧，不重播开场动画 */
  const startFrame = frame ?? (skip ? m.duration - 1 : 0);
  const shouldPlay = frame === undefined && !skip;

  React.useEffect(() => {
    if (!shouldPlay) return;
    /* 兜底 1：浏览器拦截自动播放 → 手动 play，仍不动就跳到末帧
       兜底 2：播放中途卡住（Remotion 缓冲 / 页面太慢）→ 帧号 1.5 秒不动就跳到末帧
       两条都保证：信永远会停在可读的最终状态，不会留一个空白对话框。
       注意：Player 的 imperative handle 是异步挂上的，effect 首次执行时 ref.current 可能是 null，
       所以这里先轮询等它出现，不能直接 return —— 否则兜底整条失效。 */
    let tries = 0;
    let last = -1;
    let stalls = 0;
    let waiting = 0;
    let hasAdvanced = false;
    let timer = 0;
    let boundPlayer: PlayerRef | null = null;
    const finish = () => {
      if (ended.current) return;
      ended.current = true;
      boundPlayer?.pause();
      boundPlayer?.seekTo(m.duration - 1);
      onEnded?.();
    };
    const onPlayerEnded = () => finish();
    const tick = () => {
      if (ended.current) return;
      const p = ref.current;
      if (!p) {
        if (++waiting > 40) return;
        timer = setTimeout(tick, 250);
        return;
      }
      if (boundPlayer !== p) {
        boundPlayer = p;
        p.addEventListener('ended', onPlayerEnded);
      }
      const f = p.getCurrentFrame();
      if (f > 2) hasAdvanced = true;
      if (f >= m.duration - 2) { finish(); return; }
      if (!hasAdvanced && f === 0 && tries < 2) {
        tries++;
        p.play();
      } else if (f === last) {
        if (++stalls >= 3) {
          finish();
          return;
        }
      } else {
        last = f;
        stalls = 0;
      }
      timer = setTimeout(tick, 450);
    };
    timer = setTimeout(tick, 350);
    return () => {
      clearTimeout(timer);
      boundPlayer?.removeEventListener('ended', onPlayerEnded);
    };
  }, [shouldPlay, m.duration, ref, onEnded]);

  return (
    <Player
      ref={ref}
      component={EnvelopeComp}
      durationInFrames={m.duration}
      fps={30}
      compositionWidth={W}
      compositionHeight={m.H}
      inputProps={props}
      initialFrame={startFrame}
      autoPlay={shouldPlay}
      muted
      loop={false}
      moveToBeginningWhenEnded={false}
      acknowledgeRemotionLicense
      controls={false}
      clickToPlay={false}
      doubleClickToFullscreen={false}
      spaceKeyToPlayOrPause={false}
      style={{width: '100%'}}
    />
  );
}

function mountEnvelope(
  container: HTMLElement,
  props: EnvelopeProps,
  opts?: {frame?: number; onEnded?: () => void; skip?: boolean},
) {
  /* 尺寸只在挂载时量一次：Player 会按容器宽度自动缩放，避免尺寸变化触发重渲染把动画打回第 0 帧 */
  const W = Math.max(300, Math.round(container.getBoundingClientRect().width || 560));
  const root = createRoot(container);
  const playerRef = React.createRef<PlayerRef>();
  root.render(
    <EnvelopePlayer
      props={props}
      frame={opts?.frame}
      W={W}
      playerRef={playerRef}
      onEnded={opts?.onEnded}
      skip={opts?.skip}
    />,
  );
  return {
    destroy() {
      root.unmount();
    },
    /* 当前帧号：宿主用它判断"是否已经播完"，播完就不再重播 */
    frame: () => playerRef.current?.getCurrentFrame() ?? -1,
  };
}

/* ── 胶片挂件层：每张胶片一个 Player（播完停在末帧），位置由宿主每帧写入 transform ── */
type FilmState = {photos: string[]; shown: Record<number, boolean>};

/* 单张胶片：显影动画只有 46 帧，但设备慢 / 自动播放被拦截时可能一直停在第 0 帧（照片不显示）。
   和信封一样加兜底：不动就 play，再不动就直接跳到末帧。 */
function FilmPlayer({src, index, frame}: {src: string; index: number; frame?: number}) {
  const ref = React.useRef<PlayerRef>(null);
  React.useEffect(() => {
    if (frame !== undefined) return;
    let tries = 0;
    let last = -1;
    let stalls = 0;
    let waiting = 0;
    let timer = 0;
    const tick = () => {
      const p = ref.current;
      if (!p) {                                  // Player 的 imperative handle 是异步挂上的，先等它
        if (++waiting > 40) return;
        timer = setTimeout(tick, 250);
        return;
      }
      const f = p.getCurrentFrame();
      if (f >= 44) return;                       // 显影完成，停表
      if (f === 0 && tries < 3) {
        tries++;
        p.play();
      } else if (f === last) {
        if (++stalls >= 3) {
          p.seekTo(45);
          return;
        }
      } else {
        last = f;
        stalls = 0;
      }
      timer = setTimeout(tick, 400);
    };
    timer = setTimeout(tick, 400);
    return () => clearTimeout(timer);
  }, [frame]);

  return (
    <Player
      ref={ref}
      component={FilmStrip}
      durationInFrames={46}
      fps={30}
      compositionWidth={FILM_W}
      compositionHeight={FILM_H}
      inputProps={{src, index}}
      initialFrame={frame ?? 0}
      autoPlay={frame === undefined}
      muted
      loop={false}
      moveToBeginningWhenEnded={false}
      acknowledgeRemotionLicense
      controls={false}
      clickToPlay={false}
      doubleClickToFullscreen={false}
      spaceKeyToPlayOrPause={false}
      style={{width: '100%', height: '100%'}}
    />
  );
}

function createFilmStore() {
  let state: FilmState = {photos: [], shown: {}};
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (patch: Partial<FilmState>) => {
      state = {...state, ...patch};
      listeners.forEach((l) => l());
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

function FilmLayer({
  store,
  refs,
  frame,
}: {
  store: ReturnType<typeof createFilmStore>;
  refs: React.MutableRefObject<Record<number, HTMLDivElement | null>>;
  frame?: number;
}) {
  const {photos, shown} = useSyncExternalStore(store.subscribe, store.get);

  return (
    <>
      {photos.map((src, i) =>
        shown[i] ? (
          <div
            key={i}
            ref={(node) => {
              refs.current[i] = node;
            }}
            data-film={i}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: FILM_W,
              height: FILM_H,
              transformOrigin: '50% 0%',
              willChange: 'transform',
              pointerEvents: 'auto',
              cursor: 'pointer',
            }}
          >
            <FilmPlayer src={src} index={i} frame={frame} />
          </div>
        ) : null
      )}
    </>
  );
}

function mountFilmLayer(container: HTMLElement, opts?: {frame?: number}) {
  const store = createFilmStore();
  const refs = React.createRef<Record<number, HTMLDivElement | null>>() as React.MutableRefObject<Record<number, HTMLDivElement | null>>;
  refs.current = {};
  const root = createRoot(container);
  root.render(<FilmLayer store={store} refs={refs} frame={opts?.frame} />);
  return {
    setPhotos: (photos: string[]) => store.set({photos, shown: {}}),
    show: (i: number) => {
      if (!store.get().shown[i]) store.set({shown: {...store.get().shown, [i]: true}});
    },
    hideAll: () => store.set({shown: {}}),
    el: (i: number) => refs.current[i] || null,
    destroy() {
      root.unmount();
    },
  };
}

declare global {
  interface Window {
    GiftRemotion: {
      mountEnvelope: typeof mountEnvelope;
      mountFilmLayer: typeof mountFilmLayer;
    };
  }
}

window.GiftRemotion = {mountEnvelope, mountFilmLayer};
