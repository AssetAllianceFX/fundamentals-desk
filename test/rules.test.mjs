import test from 'node:test'; import assert from 'node:assert/strict';
import { classify, surprise, cluster, kindOf, parseNum } from '../rules.mjs';
const T = [ // headline, expected rule (null = ignored), expected signs [NQ,ES,GC]
 ['Gold slides as strong dollar, Fed hike bets weigh','dollar_up','---'],
 ["Stocks slip as Trump won't block China chip curbs, U.S. strikes Cuba",'chips_curb','--0'],
 ['Chip stocks fall as Trump lets AI chip export limits on China become law','chips_curb','--0'],
 ['Fed Raises Rates 25 Basis Points at December Meeting, Projects Two or More Hikes in 2027','fed_hawkish','---'],
 ["Trump says he won't sign chips export control bill; it will still become law",'chips_curb','--0'],
 ['Gold Edges Higher as Investors Await Fed Minutes','fed_talk','000'],
 ['Stocks fall to start holiday-shortened week as tech names face pressure','recap','000'],
 ['U.S. launches precision strike on Cuba shipyard','war','--+'],
 ['Inflation jumps to three-year high, stocks fall','infl_hot','---'],
 ['Core PCE inflation cools to 2.9% in December','infl_cool','+++'],
 ['Fed unlikely to hike rates in January, Warsh says','fed_dovish','+++'],
 ['Fed officials signal further increases ahead','fed_hawkish','---'],
 ['Fed rate-cut bets fade after strong jobs data','fed_hawkish','---'],
 ['Treasury yields jump as traders dump bonds','yield_up','---'],
 ['10-year Treasury yield falls below 5%','yield_down','+++'],
 ['Payrolls rise far more than expected; job growth surges','jobs_strong','-0-'],
 ['Hiring stalls as employers cut 6,000 jobs in November','jobs_weak','+0+'],
 ['Israel and Iran agree to ceasefire','peace','++-'],
 ['Ceasefire collapses as missiles hit Kyiv','war','--+'],
 ['Boeing workers strike enters third week',null],
 ['Trump announces 25% tariffs on European cars','tariff','--0'],
 ['Trump delays tariffs on Canada by 90 days','tariff_ease','++-'],
 ['Nvidia beats estimates and raises forecast','mega_good','++0'],
 ['Micron shares tumble on weak outlook','mega_bad','--0'],
 ['Oil prices surge as OPEC trims output','oil_up','--0'],
 ['Dollar weakens to six-month low','dollar_down','+++'],
 ["I'm 62 with $1.4 million saved. Can I retire?",null],
 ['10 best stocks to buy for 2027',null],
 ['Case-Shiller home prices rose 2.4% in October','growth_talk','000'],
 ['Trump moves to fire Fed governor','fed_independence','--+'],
];
T.push(['Treasury yields climb above 5% as traders brace for Fed minutes','yield_up','---'],['Oil Climbs Near $91 on Strait of Hormuz Risk','oil_up','--0'],['Minutes of the Federal Open Market Committee, December 8-9, 2026','fed_talk','000']);
const sg = n => n > 0 ? '+' : n < 0 ? '-' : '0'; let bad = 0;
for (const [h, r, s] of T) test(h, () => { const c = classify(h); if (r === null) { if (c) assert.ok(c.rule === 'nothing', 'got ' + c.rule); return; } assert.ok(c, 'ignored'); assert.equal(c.rule, r); assert.equal(['NQ','ES','GC'].map(m => sg(c.impact[m])).join(''), s); });
test('surprises', () => { assert.equal(surprise('Core CPI m/m','0.4%','0.3%','0.2%').impact.NQ, -2); assert.equal(surprise('CPI m/m','0.2%','0.3%','').impact.GC, 1); assert.equal(surprise('Unemployment Claims','210K','188K','181K').dir, -1); assert.equal(surprise('Non-Farm Employment Change','-150K','50K','-6K').impact.ES, -2); assert.equal(surprise('CPI m/m','0.3%','0.3%','').dir, 0); assert.equal(surprise('FOMC Meeting Minutes','','',''), null); });
test('numbers and kinds', () => { assert.equal(parseNum('-101B'), -101e9); assert.equal(parseNum('<1.50%'), 1.5); assert.equal(parseNum(''), null); assert.equal(kindOf('ADP Non-Farm Employment Change').kind, 'adp'); assert.equal(kindOf('Core PCE Price Index m/m').kind, 'pce'); assert.equal(kindOf('President Trump Speaks').kind, 'trump'); });
test('same story is grouped', () => { const t = new Date().toISOString(); const i = ['Chip stocks fall as Trump lets AI chip export limits on China become law',"Trump won't block China chip export limits, letting bill become law"].map(title => ({ title, time: t, rule: 'chips_curb' })); assert.equal(cluster(i).length, 1); });
