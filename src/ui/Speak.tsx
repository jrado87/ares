import { createContext, useContext, useId } from 'react';
import { buildCatalog } from '../voice/catalog';
import { buildCatalogSl } from '../voice/catalog-sl';
import { speak, stop, useVoice, type Lang } from '../voice/player';
import type { Level } from '../personality/engine';
import { Icon } from './icons';
export const VoiceCfg = createContext<{ on: boolean; rate: number; lang: Lang; humour: Level }>({ on: true, rate: 1, lang: 'en', humour: 'sarcastic' });
const TEXT = { en: buildCatalog(), sl: buildCatalogSl() };
let owner = '';
export const transcript = (ids: string[], lang: Lang) => ids.map((i) => TEXT[lang][i]).filter(Boolean).join(' ');
export function Speak({ ids, label, mini }: { ids: string[] | (() => string[]); label: string; mini?: boolean }) {
  const { on, rate, lang } = useContext(VoiceCfg), vs = useVoice(), me = useId(), mine = owner === me;
  if (!on || (Array.isArray(ids) && !ids.length)) return null;
  const busy = mine && vs.status === 'loading', talking = mine && vs.speaking;
  const go = () => { if (talking) return stop(); owner = me; void speak(typeof ids === 'function' ? ids() : ids, rate, lang); };
  const text = busy ? `Prenašam glas ${Math.round(vs.progress * 100)} %` : talking ? 'Ustavi' : label;
  return <><button className={mini ? 'round speak' : 'speak wide'} data-on={talking} disabled={busy} onClick={go} aria-label={text}><Icon n={talking ? 'stop' : 'play'} />{!mini && <span>{text}</span>}{talking && <i className="wave" aria-hidden="true"><b /><b /><b /><b /></i>}</button>{mine && vs.error && <span className="err" role="alert">{vs.error}</span>}</>;
}
