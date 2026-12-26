import { useEffect, useRef, useState } from 'react';
import { createGame } from '../engine/index.js';
import { award } from '../storage/achievements.js';

// Plays a game config inline (gallery, search results). Destroys the game when it unmounts or the config changes.
export default function InlineGame({ config }) {
  const box = useRef(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let api;
    try { api = createGame(box.current, config, { touchControls: 'auto', onStateChange: (s) => { if (s === 'playing') award('first-game-played'); } }); api.focus(); } catch (e) { setErr(e.message); }
    return () => { if (api) api.destroy(); };
  }, [config]);
  return (<div><div ref={box} data-testid="inline-game" />{err && <p className="field-error" role="alert">{err}</p>}</div>);
}
