// Every start, both jets, both skies, from the flying camera. node tools/every.mjs OUT [starts] [skies]
import { start } from './page.mjs'; const [out, starts = 'north,dhaka,coxs,everest,andaman,phangnga,martins,krakatau', skies = 'fair,rain'] = process.argv.slice(2);
const t = await start(), p = await t.page(undefined, { detail: 'medium', hand: 1 });
for (const st of starts.split(',')) for (const sky of skies.split(',')) for (const jet of ['j10c', 'yak130']) {
  await p.evaluate(async ([st, sky, jet]) => { await GAME.act.set('sky', sky); await GAME.act.set('jet', jet); await GAME.act.pick(st); }, [st, sky, jet]); await p.waitForFunction(() => GAME.there, null, { polling: 200 }); await p.evaluate(() => GAME.act.fly()); await p.waitForFunction(() => GAME.mode === 'fly');
  await p.waitForFunction(() => GAME.world.busy() < 3 && !GAME.world.planting.missing, null, { timeout: 25000, polling: 200 }).catch(() => {}); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${st}_${sky}_${jet}.png` });
  const r = await p.evaluate(() => { const s = GAME.s; return { mode: GAME.mode, agl: Math.round(GAME.agl), V: Math.round(s.V), numbers: [...s.p, ...s.v, s.phi].every(Number.isFinite), failed: GAME.world.tiles.stats.failed }; }); console.log(st, sky, jet, JSON.stringify(r)); if (!r.numbers || r.failed) t.wrong.push(`${st} ${sky} ${jet}`); await p.evaluate(() => GAME.act.leave()); await p.waitForTimeout(200);
}
await t.end();
