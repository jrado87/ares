import { useContext, useMemo } from 'react';
import type { ActivityId } from '../voice/catalog';
import type { View } from '../lib/types';
import { ACT, ACT_IDS, LEVEL_SL, bestDay, levelOf, needsWater, planWeek, reasonSl, scoreHour } from '../lib/analysis';
import { clean, sayWin } from '../lib/speech';
import { SHORT, between, cap, dateSl, dayKey, dayName, onDay, tidy, weekday } from '../lib/text';
import { memory, useStored } from '../lib/store';
import { textOf } from '../personality/engine';
import { flavour } from '../personality/respond';
import { Speak, VoiceCfg } from '../ui/Speak';
export function PlanView({ v }: { v: View }) {
  const [id, setId] = useStored<ActivityId>('activity', 'walking'), r = ACT[id];
  const all = useMemo(() => ACT_IDS.map((a) => ({ a, top: bestDay(a, v) })), [v]), plans = useMemo(() => planWeek(id, v), [id, v]), top = all.find((x) => x.a === id)!.top, good = top && top.score >= 38;
  const { humour } = useContext(VoiceCfg), say = clean(good ? [`best.${id}.${dayKey(top.day.date, v.now)}`, sayWin(top.win), `why.${top.win!.why}`] : id === 'watering' ? ['nowater'] : [`never.${id}`]), quip = useMemo(() => flavour(say, v, top?.day.date, humour, memory), [v.fetchedAt, v.place.id, id, humour]);
  const hrs = Array.from({ length: r.to - r.from }, (_, i) => r.from + i);
  return (
    <section><h1>Kdaj za kaj</h1>
      <div className="chips" role="group" aria-label="Dejavnost">{all.map(({ a, top: t }) => <button key={a} aria-pressed={a === id} onClick={() => setId(a)}>{ACT[a].sl}<small>{t && t.score >= 38 ? SHORT[weekday(t.day.date)] : 'ne'}</small></button>)}</div>
      <div className="say"><p>{tidy(good ? `Najboljši dan za ${r.za} je ${dayName(top.day.date, v.now)}, ${between(top.win!.from, top.win!.to)}. Ocena ${top.score}/100 (${LEVEL_SL[levelOf(top.score)]}): ${reasonSl(top.win!.why, top.win, id)}.` : id === 'watering' ? 'Po vodni bilanci zalivanje ta teden ni potrebno.' : `Za ${r.za} v naslednjih dneh ne vidim dobre priložnosti.`)}</p>{quip && <p className="quip">{textOf(quip)}</p>}
        <Speak ids={quip ? [...say, quip] : say} label="Poslušaj priporočilo" /></div>
      <p className="note">Merila: {r.crit}.</p>
      <div className="heat" role="img" aria-label={`Ocena po urah za ${r.za}. Podrobnosti so v seznamu spodaj.`} style={{ gridTemplateColumns: `3.200rem repeat(${hrs.length}, 1fr)` }}>
        <span />{hrs.map((h) => <span key={h} className="hh">{h % 3 === 0 ? h : ''}</span>)}
        {plans.map((p) => [<span key={p.day.date} className="hd">{cap(SHORT[weekday(p.day.date)])}</span>, ...hrs.map((h) => { const q = p.day.hours[h], past = !q || q.t < v.now.slice(0, 13), dry = id === 'watering' && !needsWater(p.day, v), s = past ? 0 : dry ? 0 : scoreHour(id, q, v).score, best = good && top.day === p.day && h >= top.win!.from && h < top.win!.to; return <i key={p.day.date + h} data-best={best} data-past={past} title={past ? '' : `${dayName(p.day.date, v.now)} ${h}.00: ${s}/100`} style={{ '--s': s / 100 } as React.CSSProperties} />; })])}
      </div>
      <p className="heatkey"><span>0</span><i /><span>100</span><b>najboljše okno</b></p>
      <ol className="planlist">{plans.map((p) => <li key={p.day.date} data-l={levelOf(p.score)}><b>{cap(dayName(p.day.date, v.now))}<small>{dateSl(p.day.date)}</small></b><span>{p.win ? tidy(p.score >= 38 ? `${cap(between(p.win.from, p.win.to))}: ${reasonSl(p.win.why, p.win, id)}` : cap(reasonSl(p.win.why, p.win, id))) : `${cap(onDay(p.day.date, v.now))} ni več ustreznih ur`}.</span><em>{p.score}</em></li>)}</ol>
    </section>);
}
