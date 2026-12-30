// The "brain" of the dashboard. No AI, no dependencies.
// Used by scripts/update.mjs (on GitHub) and by index.html (headline checker).
// Impact numbers are [NQ, ES, GC] from -2 (strong down) to 2 (strong up).

export const MARKETS = ['NQ', 'ES', 'GC'];
export const CATEGORIES = ['Fed & rates', 'Inflation', 'Jobs & growth', 'Geopolitics', 'Trade & tariffs', 'Tech & earnings', 'Dollar & yields', 'Oil & commodities', 'Market conditions'];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Words that turn a sentence around ("won't hike", "ceasefire ends").
const NEG = /\b(won'?t|will not|not|no longer|unlikely|rules? out|ruled out|pauses?|paused|pausing|holds? off|skip(s|ped)?|fewer|less likely|(bets?|odds|fears?|worries|expectations?) (of |on |for |about )?(\w+ ){0,3}(fade|fades|ease|eases|cool|fall|drop|shrink)|(fade|ease|cool|trim|pare)s? .{0,20}(bets?|odds|fears?|worries))\b/;
// "won't block the curbs" means the curbs go ahead.
const DOUBLE = /\b(won'?t|will not|not|refuses to|declines to)\b.{0,12}\b(block|veto|stop|oppose|sign|prevent|ease|lift|delay|remove|cut|lower|exempt)/;
const UP = '(jump|jumps|jumped|surge|surges|surged|soar|soars|soared|climb|climbs|climbed|rise|rises|rose|rising|spike|spikes|spiked|higher|rally|rallies|rallied|gain|gains|accelerat\\w*|hits? (a )?(new )?(record|high)|highest|tops?|above|strengthens?|firms?)';
const DOWN = '(drop|drops|dropped|fall|falls|fell|falling|slide|slides|slid|slump|slumps|slumped|plunge|plunges|plunged|tumble|tumbles|tumbled|sink|sinks|sank|decline|declines|declined|lower|lowest|ease|eases|eased|easing|cool|cools|cooled|cooling|slow|slows|slowed|weaken|weakens|weakened|retreat|retreats|below|softer|softens?)';
const rx = s => new RegExp(s);
// Finds the direction word closest to the subject, so "inflation jumps, stocks fall" reads as inflation UP.
const near = (subject, dir, n = 40, extraUp = '', extraDown = '') => ({ test(t) {
  let best = null;
  for (const s of t.matchAll(new RegExp(`\\b(?:${subject})(?![\\w])`, 'g'))) for (const [d, src] of [['up', UP.slice(1, -1) + extraUp], ['down', DOWN.slice(1, -1) + extraDown]])
    for (const w of t.matchAll(new RegExp(`\\b(?:${src})\\b`, 'g'))) {
      const after = w.index >= s.index + s[0].length, gap = after ? w.index - s.index - s[0].length : s.index - w.index - w[0].length;
      if (gap < 0 || gap > n) continue;
      const between = after ? t.slice(s.index + s[0].length, w.index) : t.slice(w.index + w[0].length, s.index);
      const cost = gap + (after ? 0 : 8) + (/[,;:]| as | after | while | but /.test(between) ? 25 : 0);
      if (!best || cost < best.cost) best = { cost, d };
    }
  return !!best && best.d === dir;
} });

const FED = "(fed|fed's|federal reserve|federal open market committee|fomc|warsh|powell|rate[- ]setters?|policymakers?)";
const YIELD = '(treasury yields?|bond yields?|10-year|ten-year|yields?)';

// First match wins, so specific rules come before general ones.
// flip = id of the rule to use instead when a negation is found.
export const RULES = [
  { id: 'recap', cat: 'Market conditions', sev: 1, re: /\b(stocks?|stock market|wall street|futures|dow|s&p( 500)?|nasdaq|asia[- ]pacific markets?|european (markets?|stocks))\b.{0,45}\b(futures|today|close[sd]?|ends?|ended|open|live updates|slips?|falls?|fell|drops?|dips?|rises?|rose|gains?|rall(y|ies)|tumbles?|slides?|little changed|mixed|edge[sd]?|climbs?|jumps?|sinks?|lower|higher)\b/, imp: [0, 0, 0], recap: true,
    why: 'This reports a move that already happened. Look for the cause, not the move itself.', watch: 'Which story below explains the move.' },

  { id: 'fed_independence', cat: 'Fed & rates', sev: 4, re: rx(`\\b(fire|fires|fired|oust|remove|removes|replace|resign|resigns|independence)\\b.{0,50}\\b${FED}\\b|\\b${FED}\\b.{0,50}\\b(fired|ousted|resigns?|independence|steps? down)\\b`), imp: [-1, -1, 2],
    why: 'If traders doubt that the Fed can act freely, they trust the dollar and bonds less. Gold usually benefits.', watch: 'A falling dollar with rising long-term yields.' },
  { id: 'fed_dovish', cat: 'Fed & rates', sev: 4, re: rx(`\\b${FED}\\b.{0,70}\\b(cuts?|cutting|dovish|pauses?|pausing|holds? (rates? )?steady|on hold|patient|patience|done (raising|hiking))\\b|\\brate[- ]cuts?\\b|\\b(pause|end|halt).{0,25}(rate )?hikes?\\b`), imp: [2, 1, 2], flip: 'fed_hawkish', neg: /\b(won'?t|not|no|unlikely|rules? out|ruled out|fewer|dash\w*|delay\w*)\b.{0,30}\bcuts?\b|\bcuts?\b.{0,20}\b(bets?|hopes?|odds)\b.{0,12}\b(fade\w*|fall|drop|shrink|cool|dashed|trimmed)/,
    why: 'Lower or steady rates make growth stocks worth more today, and make gold easier to hold because it pays no interest.', watch: 'The 2-year and 10-year yields should fall.' },
  { id: 'fed_hawkish', cat: 'Fed & rates', sev: 4, re: rx(`\\b${FED}\\b.{0,70}\\b(hikes?|hiking|raises? (interest )?rates?|raising rates?|hawkish|tighten\\w*|higher for longer|further increases?|more increases?)\\b|\\b(rate[- ](hikes?|increases?|rises?)|interest rate hikes?|hike bets?)\\b`), imp: [-2, -1, -2], flip: 'fed_dovish',
    why: 'Higher rates make future profits worth less, which hits tech hardest. They also push investors from gold into bonds.', watch: 'The 2-year and 10-year yields and the dollar should rise.' },
  { id: 'fed_talk', cat: 'Fed & rates', sev: 3, re: rx(`\\b${FED}\\b.{0,60}\\b(minutes|meeting|speech|speaks?|says?|said|decision|statement|dot plot|outlook|chair|governor|president|officials?|testif\\w+)\\b|\\b(fomc|federal open market committee)\\b`), imp: [0, 0, 0],
    why: 'Fed news can move all three markets, but the headline alone does not show a direction. Tougher on inflation is usually negative for all three. Softer is usually positive.', watch: 'Which way the 2-year yield moves in the first minutes.' },
  { id: 'global_cb', cat: 'Fed & rates', sev: 2, re: /\b(ecb|european central bank|bank of japan|boj|bank of england|boe|bank of canada|rba|pboc)\b/, imp: [0, 0, 0],
    why: 'Other central banks matter mostly through the dollar and global yields. A surprise from Japan can shake US tech.', watch: 'The dollar, and the yen after Bank of Japan news.' },

  { id: 'infl_cool', cat: 'Inflation', sev: 4, re: near("inflation|cpi|pce|ppi|consumer prices|producer prices|wholesale prices", 'down', 40, '|hot|hotter|sticky|stubborn|persistent'), imp: [2, 1, 1],
    why: 'Cooler inflation means less pressure on the Fed to raise rates. That usually lifts all three.', watch: 'Yields should fall. If they do not, traders are not convinced.' },
  { id: 'infl_hot', cat: 'Inflation', sev: 4, re: near("inflation|cpi|pce|ppi|consumer prices|producer prices|wholesale prices", 'up', 40, '|hot|hotter|sticky|stubborn|persistent'), imp: [-2, -1, -1], flip: 'infl_cool',
    why: 'Hotter inflation makes more rate hikes likely. NQ is usually hit hardest. Gold often falls first, because yields and the dollar rise.', watch: 'Yields and the dollar should rise.' },
  { id: 'infl_talk', cat: 'Inflation', sev: 2, re: /\b(inflation|cpi|pce|ppi|consumer prices)\b/, imp: [0, 0, 0],
    why: 'Inflation decides what the Fed does next. The headline does not show whether this is hotter or cooler than expected.', watch: 'The number compared with the forecast.' },

  { id: 'recession', cat: 'Jobs & growth', sev: 4, re: /\b(recession|economy (shrinks|shrank|contracts?|contracted)|gdp (falls|fell|shrinks|contracts?)|hard landing|mass layoffs)\b/, imp: [-1, -2, 1], flip: 'growth_ok',
    why: 'Recession fear means lower company profits, so stocks usually fall. Gold can gain as a safe place and because rates may drop.', watch: 'Yields falling together with stocks.' },
  { id: 'growth_ok', cat: 'Jobs & growth', sev: 2, re: /\b(soft landing|economy (grows|grew|expands|expanded)|gdp (rises|rose|grew|grows|beats?))\b/, imp: [0, 1, -1],
    why: 'Solid growth helps company profits. While inflation is a worry, very strong growth can also mean more rate hikes.', watch: 'Whether yields jump. If they do, NQ can struggle.' },
  { id: 'jobs_weak', cat: 'Jobs & growth', sev: 4, re: /\b(payrolls?|jobs report|hiring|labor market|job growth|job openings|employers)\b.{0,45}\b(miss(es|ed)?|weak\w*|cool\w*|slow\w*|stall\w*|fell|falls?|drop\w*|lost|cut|unchanged|flat)\b|\b(unemployment( rate)?|jobless claims|layoffs)\b.{0,30}\b(rises?|rose|jumps?|climbs?|surges?|higher|spikes?|mount)\b/, imp: [1, 0, 1], needsRegime: true,
    why: 'A mild slowdown in jobs takes pressure off the Fed, which can help NQ and gold. A sharp drop is different: it raises recession fear and hurts stocks.', watch: 'If yields fall and stocks rise, traders see good news. If both fall, they fear recession.' },
  { id: 'jobs_strong', cat: 'Jobs & growth', sev: 4, re: /\b(payrolls?|jobs report|hiring|labor market|job growth|job openings|employers)\b.{0,45}\b(beats?|strong\w*|surges?|jumps?|tops?|blowout|robust|added|resilient)\b|\b(unemployment( rate)?|jobless claims)\b.{0,30}\b(falls?|fell|drops?|dips?|lower|lowest)\b/, imp: [-1, 0, -1], needsRegime: true,
    why: 'Strong jobs give the Fed room to keep raising rates. Good news for workers can be bad news for NQ and gold.', watch: 'Yields and the dollar should rise.' },
  { id: 'growth_talk', cat: 'Jobs & growth', sev: 2, re: /\b(payrolls?|jobs report|jobless claims|unemployment|gdp|retail sales|consumer (confidence|spending|sentiment)|pmi|ism|manufacturing|home (prices|sales)|housing starts|labor market)\b/, imp: [0, 0, 0],
    why: 'This tells you how strong the economy is. The headline alone does not show a clear direction.', watch: 'The number compared with the forecast, then yields.' },

  { id: 'peace', cat: 'Geopolitics', sev: 3, re: /\b(ceasefire|cease-fire|truce|peace (deal|talks|plan|agreement)|de-escalat\w+|hostages? released|withdraws? troops)\b(?!.{0,25}\b(collaps\w+|ends?|ended|break\w*|broke|fails?|violat\w+)\b)/, imp: [1, 1, -1],
    why: 'Less danger in the world lets investors take risk again. Gold can lose some safe-haven buying.', watch: 'Oil and VIX should fall.' },
  { id: 'war', cat: 'Geopolitics', sev: 4, re: /\b((air|military|missile|drone|precision|u\.?s\.?|israeli?|russian?|iran(ian)?) ?strikes?|strikes? (on|against|hit) (a |an |the )?(cuba|iran|israel|ukraine|russia|venezuela|yemen|lebanon|syria|taiwan|gaza|qatar)\w*|attacks?|attacked|invasion|invades?|missiles?|warships?|airstrikes?|troops|escalat\w+|blockade|act of war|nuclear (test|weapon|threat)|(ceasefire|truce) (collaps\w+|ends?|broke\w*))\b/, not: /\b(union|workers?|teachers|nurses|pilots|walkout|heart|panic|cyber ?attack|shark|strike price)\b/, imp: [-1, -1, 1], haven: true,
    why: 'Danger usually pushes investors out of stocks and into safe places such as gold. If they choose the dollar instead, gold can fall.', watch: 'The dollar, oil and VIX. A jump in the dollar can cancel the gold move.' },
  { id: 'geo_talk', vague: true, cat: 'Geopolitics', sev: 2, re: /\b(sanctions?|tensions?|military|pentagon|nato|cuba|iran|taiwan strait|ukraine|kremlin|houthi|strait of hormuz)\b/, imp: [0, 0, 1],
    why: 'Background tension. It matters if it grows into something that threatens trade, oil or a wider conflict.', watch: 'Oil and gold rising together.' },

  { id: 'chips_curb', cat: 'Trade & tariffs', sev: 4, re: /\b(chips?|semiconductors?|nvidia|ai chip|blackwell)\b.{0,60}\b(export|curbs?|controls?|ban|bans|banned|restrict\w*|limits?|blacklist)\b|\b(export (controls?|curbs?|limits?|ban)|chip (ban|curbs?))\b/, imp: [-2, -1, 0], flip: 'chips_ease',
    why: 'Chip makers lose sales. NQ is packed with chip and AI companies, so it feels this much more than ES.', watch: 'Nvidia and the chip sector before the open.' },
  { id: 'chips_ease', cat: 'Trade & tariffs', sev: 3, not: DOUBLE, re: /\b(eases?|lifts?|loosens?|relax\w*|approves?)\b.{0,40}\b(chip|semiconductor|export|nvidia)\w*/, imp: [2, 1, 0],
    why: 'Easier rules open sales for chip makers, which helps NQ most.', watch: 'Nvidia and the chip sector.' },
  { id: 'tariff_ease', cat: 'Trade & tariffs', sev: 4, re: /\b(tariffs?|trade (war|deal|truce))\b.{0,50}\b(delay\w*|paus\w*|cuts?|lower\w*|remov\w*|lifts?|eas\w*|exempt\w*|rollback|struck down|reached|signed)\b|\b(delays?|delayed|pauses?|paused|cuts?|lowers?|removes?|lifts?|eases?|exempts?|scraps?|drops?)\b.{0,30}\btariffs?\b|\btrade (deal|truce|agreement)\b/, not: DOUBLE, imp: [2, 1, -1],
    why: 'Lower trade barriers help company profits and calm inflation worries.', watch: 'NQ leading ES higher.' },
  { id: 'tariff', cat: 'Trade & tariffs', sev: 4, re: /\b(tariffs?|trade war|import (tax|duties)|retaliat\w+)\b/, imp: [-2, -1, 0], flip: 'tariff_ease',
    why: 'Tariffs raise costs for companies and can push inflation up. NQ is exposed through global supply chains. Gold can go either way.', watch: 'Whether the threat has a start date, and how China or Europe answers.' },

  { id: 'yield_up', cat: 'Dollar & yields', sev: 4, re: near(YIELD, 'up'), imp: [-2, -1, -2], flip: 'yield_down',
    why: 'When safe bonds pay more, investors pay less for growth stocks and have less reason to hold gold.', watch: 'The 10-year yield staying up, not just a quick spike.' },
  { id: 'yield_down', cat: 'Dollar & yields', sev: 3, re: near(YIELD, 'down'), imp: [2, 1, 2],
    why: 'Lower yields make growth stocks and gold more attractive.', watch: 'Why yields fell. If the reason is recession fear, stocks may not follow.' },
  { id: 'dollar_up', cat: 'Dollar & yields', sev: 3, re: near('(u\\.?s\\.? )?dollar( index)?|greenback', 'up', 25, '|strong|stronger|firm', '|weak|weaker'), imp: [-1, -1, -2], flip: 'dollar_down',
    why: 'Gold is priced in dollars, so a stronger dollar makes it more expensive for the rest of the world.', watch: 'The dollar index and gold moving in opposite directions.' },
  { id: 'dollar_down', cat: 'Dollar & yields', sev: 3, re: near('(u\\.?s\\.? )?dollar( index)?|greenback', 'down', 25, '|strong|stronger|firm', '|weak|weaker'), imp: [1, 1, 2],
    why: 'A weaker dollar makes gold cheaper for foreign buyers and helps US companies that sell abroad.', watch: 'The dollar index and gold moving in opposite directions.' },
  { id: 'fiscal', cat: 'Dollar & yields', sev: 3, re: /\b(government shutdown|debt ceiling|credit rating|downgrades? (the )?(u\.?s\.?|america)|treasury auction|budget deficit)\b/, imp: [-1, -1, 1],
    why: 'Doubts about US finances can push long-term yields up and send some money to gold.', watch: 'The 10-year yield and gold rising together.' },

  { id: 'bank_stress', cat: 'Market conditions', sev: 5, re: /\b(bank (failure|run|collapse)|liquidity crisis|credit crunch|margin calls?|trading halt(ed)?|circuit breaker|flash crash|financial crisis)\b/, imp: [-2, -2, 2],
    why: 'Stress in the financial system makes everyone sell risk at once. Gold can dip first if traders need cash, then recover.', watch: 'VIX jumping, and bank stocks.' },

  { id: 'mega_bad', cat: 'Tech & earnings', sev: 4, re: rx(`\\b(nvidia|apple|microsoft|alphabet|google|amazon|meta|tesla|broadcom|micron|amd|tsmc|openai|chip stocks?|semiconductors?|tech stocks?|ai (stocks?|trade|bubble))\\b.{0,55}\\b(miss(es|ed)?|warns?|cuts? (forecast|guidance|outlook)|weak\\w*|disappoint\\w*|probe|lawsuit|antitrust|sell-?off|bubble|delays?|scandal|${DOWN.slice(1)}\\b`), imp: [-2, -1, 0],
    why: 'A few giant tech companies make up a large part of NQ. When they fall, NQ falls more than ES.', watch: 'Whether other tech names follow, or it stays with one company.' },
  { id: 'mega_good', cat: 'Tech & earnings', sev: 4, re: rx(`\\b(nvidia|apple|microsoft|alphabet|google|amazon|meta|tesla|broadcom|micron|amd|tsmc|openai|chip stocks?|semiconductors?|tech stocks?|ai (stocks?|trade))\\b.{0,55}\\b(beats?|raises? (forecast|guidance|outlook)|strong\\w*|record|breakthrough|${UP.slice(1)}\\b`), imp: [2, 1, 0],
    why: 'A few giant tech companies make up a large part of NQ. When they rise, NQ gains more than ES.', watch: 'Whether other tech names follow, or it stays with one company.' },
  { id: 'mega_talk', cat: 'Tech & earnings', sev: 2, re: /\b(nvidia|microsoft|alphabet|broadcom|micron|tsmc|openai|data centers?|chipmakers?|semiconductors?|artificial intelligence|ai spending)\b/, imp: [0, 0, 0],
    why: 'Big tech and AI news matters for NQ, but this headline does not show a direction.', watch: 'The stock itself before the open.' },
  { id: 'earnings', cat: 'Tech & earnings', sev: 2, re: /\b(earnings season|quarterly (results|earnings)|profit warning)\b/, imp: [0, 0, 0],
    why: 'Company results matter for the index when the company is very large, or when many say the same thing.', watch: 'Results from the biggest companies.' },

  { id: 'oil_up', cat: 'Oil & commodities', sev: 3, re: near('oil( prices?)?|crude|brent|wti|gasoline prices?', 'up', 30), not: /\bolive\b/, imp: [-1, -1, 0],
    why: 'Expensive oil raises costs and can lift inflation, which keeps the Fed tough. Energy shares soften the hit for ES.', watch: 'Whether yields rise with oil.' },
  { id: 'oil_down', cat: 'Oil & commodities', sev: 2, re: near('oil( prices?)?|crude|brent|wti|gasoline prices?', 'down', 30), not: /\bolive\b/, imp: [1, 0, 0],
    why: 'Cheaper oil helps calm inflation. A very sharp fall can also mean demand is weak.', watch: 'Whether yields ease too.' },
  { id: 'opec', cat: 'Oil & commodities', sev: 2, re: /\bopec\b/, imp: [0, 0, 0],
    why: 'OPEC decides how much oil many big producers pump. Less supply can lift oil and inflation.', watch: 'The oil price.' },
  { id: 'gold_buy', cat: 'Oil & commodities', sev: 3, re: /\bcentral banks?\b.{0,40}\b(buy\w*|bought|purchas\w*|add\w*)\b.{0,25}\bgold\b|\bgold (reserves|demand)\b.{0,30}\b(rise|rises|rose|jump\w*|record|surge\w*)\b/, imp: [0, 0, 2],
    why: 'Central banks buy large amounts and hold them for years. That supports the gold price underneath.', watch: 'Gold holding up even when the dollar rises.' },
  { id: 'gold_recap', cat: 'Oil & commodities', sev: 1, re: /\b(gold|silver|bullion)\b.{0,40}\b(slides?|slips?|falls?|fell|rises?|rose|gains?|edges?|steady|drops?|jumps?|record|rebounds?|price)\b/, imp: [0, 0, 0], recap: true,
    why: 'This reports a gold move that already happened. Look for the cause: usually yields, the dollar or fear.', watch: 'The dollar and the 10-year yield.' },
];
const BY = Object.fromEntries(RULES.map(r => [r.id, r]));

// Personal finance, lifestyle and stock-tip stories that never help an index trader.
const NOISE = /\b(my (husband|wife|mother|father|brother|sister|parents|son|daughter|boss)|i'?m \d\d|we'?re (both )?\d\d|retire(ment|d|es)?|401\(?k\)?|social security|credit cards?|mortgage tips|best (stocks|cd|savings|credit|travel|gifts)|how to|here'?s how|should i|recipe|celebrity|horoscope|cramer|jim cramer|buffett'?s|stocks? to (buy|watch|own)|dividend stocks?|analyst (picks|calls)|top picks|podcast|obituary|nfl|nba|movie|box office|side hustle|wellness|gift|etiquette|inherit\w*|crossword|quiz)\b/;
const SOFT = /\bsens?\. |\b(senator|could|may|might|opinion|why|what to know|analysts? sees?|predicts?|forecasters?|explained|history suggests|\?)/;

export const norm = s => String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

/** Classify one headline. Returns null when it is noise or not about markets. */
export function classify(title, { fedMode = 'hiking', official = false } = {}) {
  const t = norm(title);
  if (!t || NOISE.test(t)) return null;
  const match = (r, x) => r.re.test(x) && !(r.not && r.not.test(t));
  const hits = RULES.filter(r => match(r, t));
  if (!hits.length) return null;
  // Recaps ("Stocks fall as Fed hike bets rise") name the cause after "as/after/on/amid": judge the cause, clause by clause.
  let rule = hits.find(h => !h.recap && !h.vague && h.imp.some(Boolean)) || hits.find(h => !h.recap), scope = t; // a clear direction beats vague talk
  if (hits.some(h => h.recap)) {
    rule = null;
    const first = t.split(/[,;:]/)[0];
    if (!RULES.some(r => r.recap && match(r, first))) rule = RULES.find(r => !r.recap && match(r, first)), scope = first;
    const cause = t.split(/\b(?:as|after|amid|following|because|on)\b/).slice(1).join(' ');
    for (const c of [cause.split(',')[0], cause]) if (!rule && c) { rule = RULES.find(r => !r.recap && match(r, c)); scope = c; }
    rule ||= hits.find(h => h.recap);
  }
  if (rule.flip && (rule.neg || NEG).test(scope) && !(rule.cat === 'Trade & tariffs' && DOUBLE.test(scope))) rule = BY[rule.flip];
  let imp = [...rule.imp];
  if (rule.needsRegime && fedMode === 'cutting') imp = rule.id === 'jobs_weak' ? [0, -1, 1] : [1, 1, -1];
  let sev = rule.sev + (official ? 1 : 0) - (SOFT.test(t) || /\?$/.test(t) ? 1 : 0);
  if (/^mega_(good|bad)$/.test(rule.id) && !/nvidia|chip|semiconductor|tech stocks|\bai\b/.test(t)) sev--; // one company, not the whole sector
  return { rule: rule.id, category: rule.cat, severity: clamp(sev, 1, 5), impact: toImpact(imp), meaning: rule.why, watch: rule.watch, recap: !!rule.recap, haven: !!rule.haven };
}
export const toImpact = a => ({ NQ: a[0], ES: a[1], GC: a[2] });

// ---------- Economic releases ----------
// inverse = a higher number means a WEAKER economy.
export const KINDS = [
  { kind: 'minutes', re: /fomc meeting minutes/i, sev: 5, note: 'Notes from the last Fed meeting. Look for how many officials want higher rates.',
    sc: [['"Most" or "many" want more hikes', 'Yields and the dollar likely rise. Negative for NQ, ES and gold, NQ most.'], ['Only "some" want more, or several want a pause', 'Relief. Positive for NQ, ES and gold.'], ['Nothing new', 'Often a quick spike both ways, then back to the earlier trend.']] },
  { kind: 'fed', re: /federal funds rate|fomc (statement|press|economic)|fed rate decision/i, sev: 5, note: 'The Fed sets interest rates. The message about what comes next often matters more than the decision.',
    sc: [['Higher rate or tougher message than expected', 'Negative for NQ, ES and gold.'], ['Softer than expected', 'Positive for all three.']] },
  { kind: 'fedspeak', re: /fomc member|fed chair/i, sev: 2, note: 'A Fed official speaks. Only a new message about rates moves markets.', sc: [] },
  { kind: 'cpi', re: /\bcpi\b/i, sev: 5, note: 'Consumer inflation, the number the Fed watches closely.', hot: [-2, -1, -1], cool: [2, 1, 1],
    sc: [['Hotter than forecast', 'Negative for all three, NQ most.'], ['Cooler than forecast', 'Positive for all three.']] },
  { kind: 'pce', re: /\bpce\b/i, sev: 4, note: "The Fed's preferred inflation measure.", hot: [-2, -1, -1], cool: [2, 1, 1],
    sc: [['Hotter than forecast', 'Negative for all three, NQ most.'], ['Cooler than forecast', 'Positive for all three.']] },
  { kind: 'ppi', re: /\bppi\b/i, sev: 4, note: 'Prices that businesses pay. It can hint at future consumer inflation.', hot: [-1, -1, -1], cool: [1, 1, 1],
    sc: [['Hotter than forecast', 'Mild negative for all three.'], ['Cooler than forecast', 'Mild positive for all three.']] },
  { kind: 'wages', re: /average hourly earnings/i, sev: 4, note: 'Wage growth. Fast wages can keep inflation high.', hot: [-1, -1, -1], cool: [1, 1, 1],
    sc: [['Above forecast', 'More inflation worry. Negative for all three.'], ['Below forecast', 'Positive for all three.']] },
  { kind: 'jobs', re: /non-?farm employment|nonfarm payrolls|jobs report/i, not: /adp/i, sev: 5, note: 'How many jobs the US added. One of the biggest movers of the month.', hot: [-1, 0, -1], cool: [1, 0, 1], scared: -100,
    sc: [['Much stronger', 'More hikes likely. Negative for NQ and gold, mixed for ES.'], ['A bit weaker', 'Less pressure on the Fed. Positive for NQ and gold.'], ['Very weak', 'Recession fear. Negative for NQ and ES, positive for gold.']] },
  { kind: 'unemployment', re: /unemployment rate/i, sev: 5, inverse: true, note: 'Share of people looking for work.', hot: [-1, 0, -1], cool: [1, 0, 1],
    sc: [['Higher than forecast', 'Less pressure on the Fed, but a big jump raises recession fear.'], ['Lower than forecast', 'More hikes possible. Negative for NQ and gold.']] },
  { kind: 'claims', re: /unemployment claims|jobless claims/i, sev: 3, inverse: true, note: 'New requests for unemployment benefits last week.', hot: [-1, 0, -1], cool: [1, 0, 1],
    sc: [['Well above forecast', 'Jobs are weakening. Usually positive for NQ and gold, unless it looks like recession.'], ['Below forecast', 'Jobs are solid. Mild negative for NQ and gold.']] },
  { kind: 'jolts', re: /jolts/i, sev: 3, note: 'Number of open jobs.', hot: [-1, 0, -1], cool: [1, 0, 1],
    sc: [['More openings than forecast', 'Mild negative for NQ and gold.'], ['Fewer openings', 'Mild positive for NQ and gold.']] },
  { kind: 'adp', re: /adp/i, sev: 3, note: 'A private estimate of job growth. It is not a reliable guide to the official report.', hot: [-1, 0, -1], cool: [1, 0, 1], sc: [['Stronger than forecast', 'Mild negative for NQ and gold.'], ['Weaker than forecast', 'Mild positive for NQ and gold.']] },
  { kind: 'gdp', re: /\bgdp\b(?!.*price)/i, sev: 4, note: 'Growth of the whole economy.', hot: [0, 1, -1], cool: [0, -1, 1],
    sc: [['Stronger than forecast', 'Helps ES, but more hikes are possible. Negative for gold.'], ['Weaker than forecast', 'Growth worry. Negative for ES, positive for gold.']] },
  { kind: 'retail', re: /retail sales/i, sev: 4, note: 'How much shoppers are spending.', hot: [-1, 0, -1], cool: [1, 0, 1],
    sc: [['Stronger than forecast', 'More hikes possible. Negative for NQ and gold.'], ['Weaker than forecast', 'Less pressure on the Fed. Positive for NQ and gold.']] },
  { kind: 'pmi', re: /\b(pmi|ism)\b/i, sev: 3, note: 'A business survey. Above 50 means growth.', hot: [-1, 0, -1], cool: [1, 0, 1],
    sc: [['Well above forecast', 'Strong growth, more hikes possible. Mild negative for NQ and gold.'], ['Well below forecast', 'Less pressure on the Fed. Mild positive for gold, mixed for ES.']] },
  { kind: 'confidence', re: /consumer (confidence|sentiment)|inflation expectations/i, sev: 3, note: 'How people feel about the economy.', sc: [] },
  { kind: 'auction', re: /auction/i, sev: 2, note: 'Shows how much demand there is for US debt.', sc: [['Weak demand', 'Yields rise, which pressures NQ and gold.'], ['Strong demand', 'Yields ease, which helps NQ and gold.']] },
  { kind: 'trump', re: /president \w+ speaks/i, sev: 3, note: 'Unscripted remarks can move markets without warning, mostly on tariffs and the Fed.', sc: [] },
  { kind: 'holiday', re: /bank holiday|market(s)? closed/i, sev: 2, note: 'Markets are closed or very quiet.', sc: [] },
  { kind: 'oilstock', re: /crude oil inventories/i, sev: 1, note: 'Weekly US oil stockpiles. Moves oil more than NQ, ES or gold.', sc: [] },
];
export const kindOf = title => KINDS.find(k => k.re.test(title) && !(k.not && k.not.test(title)));

export function parseNum(s) {
  const m = norm(s).replace(/[,<>$]/g, '').match(/^(-?\d*\.?\d+)\s*(%|[kmbt])?/);
  if (!m) return null;
  return +m[1] * ({ k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[m[2]] || 1);
}
/** Compare a released number with its forecast (or the prior when there is no forecast). */
export function surprise(title, actual, forecast, prior, { fedMode = 'hiking' } = {}) {
  const k = kindOf(title), a = parseNum(actual), base = parseNum(forecast) ?? parseNum(prior);
  if (!k || !k.hot || a === null || base === null) return null;
  const vs = parseNum(forecast) !== null ? 'forecast' : 'the prior reading';
  const d = a - base;
  if (Math.abs(d) < 1e-9) return { dir: 0, impact: toImpact([0, 0, 0]), text: `In line with ${vs}. Usually a small or short move.` };
  const strong = k.inverse ? d < 0 : d > 0;
  let imp = strong ? k.hot : k.cool;
  const growth = !['cpi', 'pce', 'ppi', 'wages', 'gdp'].includes(k.kind);
  if (growth && fedMode === 'cutting') imp = strong ? [1, 1, -1] : [-1, -1, 1];
  if (k.scared !== undefined && a / 1e3 <= k.scared) imp = [-1, -2, 1];
  const infl = ['cpi', 'pce', 'ppi', 'wages'].includes(k.kind);
  const text = infl ? (strong ? `Hotter than ${vs}, so more pressure on the Fed to raise rates.` : `Cooler than ${vs}, so less pressure on the Fed to raise rates.`)
    : imp[1] === -2 ? `Much weaker than ${vs}. This is the size of drop that raises recession fear.`
    : strong ? `Stronger than ${vs}. The economy looks solid, which gives the Fed room to stay tough.` : `Weaker than ${vs}. The economy looks softer, which takes pressure off the Fed.`;
  return { dir: strong ? 1 : -1, impact: toImpact(imp), text };
}

// ---------- Grouping the same story from several sites ----------
const STOP = new Set('a an and are as at be but by for from has have in into is it its of on or over says said that the their this to up was were will with after amid about than more new us u.s. he she they his her not what why how who stocks stock market markets news'.split(' '));
export const tokens = t => new Set(norm(t).replace(/[^a-z0-9.% ]/g, ' ').split(' ').map(w => w.replace(/\.$/, '').replace(/(ing|ed|es|s)$/, '')).filter(w => w.length > 2 && !STOP.has(w)));
export function similar(a, b) { let n = 0; for (const w of a) if (b.has(w)) n++; return n / Math.max(1, Math.min(a.size, b.size)); }

export function cluster(items) {
  const out = [];
  for (const it of [...items].sort((a, b) => Date.parse(b.time) - Date.parse(a.time))) {
    const tk = tokens(it.title);
    const c = out.find(c => c.rule === it.rule && (similar(tk, c.tk) >= 0.5 || (similar(tk, c.tk) >= 0.34 && [...tk].filter(w => c.tk.has(w)).length >= 3)));
    if (c) { c.items.push(it); for (const w of tk) if (c.tk.size < 24) c.tk.add(w); }
    else out.push({ rule: it.rule, tk, items: [it] });
  }
  return out;
}

// ---------- Market lean ----------
/** drivers: {yieldBp, dollarPct, vixPct}; stories: [{impact, severity, ageH, title}] */
const NAMES = { 'Fed & rates': 'Fed news', Inflation: 'inflation news', 'Jobs & growth': 'news on jobs and growth', Geopolitics: 'world news', 'Trade & tariffs': 'trade news', 'Tech & earnings': 'tech news', 'Dollar & yields': 'news on yields and the dollar', 'Oil & commodities': 'commodity news', 'Market conditions': 'market stress' };
export function lean(drivers, stories) {
  const res = {};
  const W = { NQ: { y: -0.2, d: -0.8, v: -0.1 }, ES: { y: -0.12, d: -0.6, v: -0.12 }, GC: { y: -0.16, d: -3, v: 0.03 } };
  for (const m of MARKETS) {
    const parts = [], w = W[m];
    const add = (v, up, dn) => { if (Number.isFinite(v) && Math.abs(v) >= 0.2) parts.push({ v: clamp(v, -1.5, 1.5), t: v > 0 ? up : dn }); };
    if (Number.isFinite(drivers.yieldBp)) add(drivers.yieldBp * w.y, 'the 10-year yield is falling', 'the 10-year yield is rising');
    if (Number.isFinite(drivers.dollarPct)) add(drivers.dollarPct * w.d, 'the dollar is weaker', 'the dollar is stronger');
    if (Number.isFinite(drivers.vixPct)) add(drivers.vixPct * w.v, m === 'GC' ? 'fear is rising' : 'fear (VIX) is easing', m === 'GC' ? 'fear is easing' : 'fear (VIX) is rising');
    const byRule = {};
    for (const s of stories) {
      const v = s.impact[m] * (s.severity / 5) * Math.pow(0.5, (s.ageH || 0) / 10) * 0.7;
      if (v) ((byRule[s.category] ||= { v: 0, top: 0, t: '' }).v += v, Math.abs(v) > byRule[s.category].top && (byRule[s.category].top = Math.abs(v)));
    }
    for (const [cat, b] of Object.entries(byRule)) if (Math.abs(b.v) >= 0.15) parts.push({ v: clamp(b.v, -1.2, 1.2), t: `${NAMES[cat]} is ${b.v > 0 ? 'supportive' : 'negative'}` });
    const raw = parts.reduce((s, p) => s + p.v, 0);
    const score = raw >= 1.6 ? 2 : raw >= 0.5 ? 1 : raw <= -1.6 ? -2 : raw <= -0.5 ? -1 : 0;
    const main = parts.filter(p => score === 0 || Math.sign(p.v) === Math.sign(score)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 3);
    const against = parts.filter(p => score && Math.sign(p.v) !== Math.sign(score)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
    const join = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
    const cap = s => s[0].toUpperCase() + s.slice(1);
    let why = !main.length ? 'Nothing in the news, yields or dollar points clearly either way.' : (score === 0 ? 'The signals pull in different directions or are small: ' + join(main.map(p => p.t)) : cap(join(main.map(p => p.t)))) + '.';
    if (against) why += ` On the other side, ${against.t}.`;
    const flip = m === 'GC'
      ? (score > 0 ? 'A stronger dollar, rising yields, or calmer world news.' : 'A weaker dollar, falling yields, or a serious jump in fear.')
      : (score > 0 ? 'A jump in yields, hot inflation data, or bad news from big tech.' : 'Falling yields, softer Fed talk, or good news from big tech.');
    res[m] = { score, raw: Math.round(raw * 100) / 100, why, flip: score === 0 ? (m === 'GC' ? 'A clear move in the dollar or the 10-year yield would give it a direction.' : 'A clear move in yields or a big headline would give it a direction.') : flip };
  }
  return res;
}
