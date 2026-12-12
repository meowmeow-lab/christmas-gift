import React from 'react';
import {Composition} from 'remotion';
import {EnvelopeComp, envelopeMetrics} from './Envelope';
import {FilmStrip, FILM_H, FILM_W} from './FilmStrip';

export const Root: React.FC = () => {
  const body = '雪落下来的时候，我想到了你。\n想起那些很普通、后来却总会想起的日子。\n愿这个冬天，你有热茶、好梦，还有想见就能见到的人。\n圣诞快乐。';
  const m = envelopeMetrics(600, body);
  return (
    <>
      <Composition
        id="Envelope"
        component={EnvelopeComp}
        durationInFrames={m.duration}
        fps={30}
        width={600}
        height={m.H}
        defaultProps={{to: '你', from: '我', body, hasPhotos: true}}
      />
      <Composition
        id="FilmStrip"
        component={FilmStrip}
        durationInFrames={46}
        fps={30}
        width={FILM_W}
        height={FILM_H}
        defaultProps={{src: '', index: 0}}
      />
    </>
  );
};
