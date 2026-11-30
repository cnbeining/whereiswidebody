import { extractWidebodiesFromText, getCabinProfile, isFreighter, isNarrowbody, normalizeAircraft, WIDEBODY_SPECS } from './aircraft';
import { AIRLINES_BY_CODE, AIRPORTS_BY_IATA, greatCircleDistanceKm, resolveAirline, resolveAirport, type AirlineInfo } from './airports';
import type { ArticleRecord, DatePrecision, ParsedClaim, RouteFlightDTO, RouteSummaryDTO } from './types';

export const PARSER_VERSION = '1.0.0';
export type ReconciledRoute = Omit<RouteSummaryDTO, 'flight' | 'nextDeparture'>;
export type ReconciledFlight = RouteFlightDTO;
type Input = { url: string; title: string; htmlBody: string; publishedAt: string; tags?: string[]; categories?: string[] };
type Window = { validFrom: string; validTo: string; datePrecision: DatePrecision };
type Pair = [string, string];
const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
const stamp = `(\\d{2}(?:${months.join('|')})\\d{2})`;
const utc = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
const shift = (date: string, days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
const weekday = (date: string) => (new Date(date).getUTCDay() + 6) % 7;
const windowOf = (validFrom: string, validTo: string, datePrecision: DatePrecision): Window => ({ validFrom, validTo, datePrecision });
function parseDate(raw: string) {
  const day = Number(raw.slice(0, 2)), month = months.indexOf(raw.slice(2, 5).toUpperCase());
  const date = utc(2000 + Number(raw.slice(-2)), month, day);
  return month !== -1 && Number(date.slice(-2)) === day ? date : null;
}
function lastSunday(year: number, month: number) {
  const last = utc(year, month + 1, 0);
  return shift(last, -new Date(last).getUTCDay());
}
function season(text: string): Window | null {
  const quarter = /\b([1-4])Q(\d\d)\b/i.exec(text);
  if (quarter) {
    const year = 2000 + Number(quarter[2]), end = Number(quarter[1]) * 3;
    return windowOf(utc(year, end - 3, 1), utc(year, end, 0), 'approximate');
  }
  const month = /\b(Jan\w*|Feb\w*|Mar(?:ch)?|Apr\w*|May|Jun\w*|Jul\w*|Aug\w*|Sep\w*|Oct\w*|Nov\w*|Dec\w*)[ -]+(20\d\d)\b/i.exec(text);
  if (month) {
    const m = months.indexOf(month[1].slice(0, 3).toUpperCase()), y = Number(month[2]);
    return windowOf(utc(y, m, 1), utc(y, m + 1, 0), 'approximate');
  }
  const code = /\bN([SW])(\d\d)\b/i.exec(text), winter = /\b(20\d\d)\/(\d\d)\b/.exec(text);
  const named = /\b(?:northern\s+)(winter|summer)\s+(20\d\d)\b/i.exec(text);
  if (!code && !winter && !named) return null;
  const y = code ? 2000 + Number(code[2]) : Number((winter ?? named)![winter ? 1 : 2]);
  const summer = code ? code[1].toUpperCase() === 'S' : named?.[1].toLowerCase() === 'summer';
  return summer ? windowOf(lastSunday(y, 2), shift(lastSunday(y, 9), -1), 'season') :
    windowOf(lastSunday(y, 9), shift(lastSunday(y + 1, 2), -1), 'season');
}

// null means no date evidence on this line; [] means invalid evidence (do not fall back).
function windows(text: string, fallback: Window | null, published: string): Window[] | null {
  text = text.replace(/(?:as of|weekend of|schedule update|yesterday)\s*\(?\d{2}[A-Z]{3}\d{2}\b/gi,'')
    .replace(/\binstead of\s+\d{2}[A-Z]{3}\d{2}\b/gi, '');
  const ranges = [...text.matchAll(new RegExp(`\\b${stamp}\\s*(?:[-–—]|to|through|and)\\s*${stamp}\\b`, 'gi'))];
  if (ranges.length) return ranges.flatMap(([, a, b]) => {
    const start = parseDate(a), end = parseDate(b);
    const extension = text.match(new RegExp(`\\bextended (?:to|until) ${stamp}\\b`, 'i'));
    const until = extension && parseDate(extension[1]);
    return start && end && start <= end ? [windowOf(start, until && until > end ? until : end, 'exact')] : [];
  });
  const hit = new RegExp(`\\b(?:(eff(?:ective)?|from|starting|until|through|on(?:/after)?)\\s+)?${stamp}\\b`, 'i').exec(text);
  if (!hit) return null;
  const date = parseDate(hit[2]);
  if (!date) return [];
  if (/^until|through/i.test(hit[1])) return published <= date ? [windowOf(published, date, 'approximate')] : [];
  if (/^(?:eff|from|starting|on\/after)/i.test(hit[1])) return [windowOf(date, fallback && fallback.validTo >= date ? fallback.validTo : shift(date, 120), 'approximate')];
  return [windowOf(date, date, 'exact')];
}
const entities: Record<string, string> = { amp: '&', nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', quot: '"', apos: "'", lt: '<', gt: '>' };
function clean(html: string) {
  return html.replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r?\n/g, html.includes('<') ? ' ' : '\n').replace(/<br\b[^>]*>|<\/(?:p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ').replace(/&(#(?:\d+|x[\da-f]+)|\w+);/gi, (all, key: string) => {
      if (key[0] !== '#') return entities[key.toLowerCase()] ?? all;
      const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    }).split('\n').map(s => s.replace(/[\s*]+/g, ' ').trim()).filter(s => s && !/^Published (?:at|on)\b/i.test(s));
}

function edge(text: string, left: boolean) {
  const words = text.trim().split(/\s+/);
  for (let n = Math.min(7, words.length); n > 0; n--) {
    const part = (left ? words.slice(-n) : words.slice(0, n)).join(' ').replace(/^[,(:]+|[.,):]+$/g, '');
    const airport = resolveAirport(part);
    if (airport && (airport.iata !== part.toUpperCase() || part === part.toUpperCase())) return airport.iata;
  }
  return null;
}
// An unresolved route heading must also reset context (e.g. Denver – Frankfurt).
function routeHeader(text: string): { pair: Pair | null } | null {
  const separators = [...text.matchAll(/\s*[–—]\s*|\s+-\s+|(?<=[A-Za-z])-(?=[A-Z])|\s+\/\s+|\s+to\s+(?=[A-Z])/g)];
  let pair: Pair | null = null, found = false;
  for (const m of separators) {
    const left = text.slice(0, m.index), right = text.slice(m.index! + m[0].length);
    if (!/[\p{L})]$/u.test(left) || !/^[\p{L}(]/u.test(right)) continue;
    const a = edge(left, true), b = edge(right, false);
    if (m[0].trim() === 'to' && !(a && b)) continue;
    if (found) return { pair: null }; // multi-city headers need timetable evidence per leg
    found = true;
    if (a && b && a !== b) pair = [a, b];
  }
  return found ? { pair } : null;
}
function carrier(text: string) {
  for (const info of Object.values(AIRLINES_BY_CODE)) {
    if ([info.name, ...info.aliases].some(s => text.toLowerCase().startsWith(s.toLowerCase() + ' '))) return info;
  }
  return resolveAirline(text);
}
const operator = /\(Hawaiian(?: Airlines)?\)|operated by Hawaiian/i;
const rowStart = /^([A-Z0-9]{2})\s?(\d{1,4}[A-Z]?)\s+([A-Z]{3})([0-2]\d[0-5]\d)\s*[-–—]/;
const removal = /\b(?:closes? reservations|suspend(?:s|ed)|remov(?:es?|ed|al)|cancel(?:led|ed|s)|discontinu(?:es|ed)|ends?|withdraw(?:s|n)?)\b/i;
function equipment(text: string, fallback: string) {
  if (isFreighter(text) || /\bferry\b/i.test(text)) return [];
  // Traffic counts and passenger capacities can look like equipment codes (e.g. 332 flights).
  text = text.replace(/\b\d+\s*(?:(?:to|from)\s*\d+\s*)?(?:weekly|daily|flights?|seats?|[- ]seater|frequencies)\b/gi,' ')
    .replace(/\b[A-Z0-9]{2}\d{1,4}\s*\/\s*\d{1,4}\b/g,' ');
  const swap = /\b(replaced by|replaced with|instead of|replac(?:es|ing))\b/i.exec(text);
  let newType = text, oldType = '';
  if (swap) {
    const before = text.slice(0, swap.index), after = text.slice(swap.index + swap[0].length);
    [newType, oldType] = /^replaced/i.test(swap[0]) ? [after, before] : [before, after];
  }
  const action: ParsedClaim['action'] = removal.test(text) ? 'withdraw' : swap ? 'replace' : 'add';
  const incoming = extractWidebodiesFromText(newType), outgoing = extractWidebodiesFromText(oldType);
  const types = incoming.length ? incoming : swap && outgoing.length ? outgoing :
    !isNarrowbody(text) ? extractWidebodiesFromText(fallback) : [];
  return [...new Map(types.map(t => [t.code, t])).values()].map(t => ({ aircraftCode: t.code, aircraftRaw: t.matched,
    action: swap && !incoming.length && outgoing.length ? 'withdraw' as const : action }));
}
function operatingDays(raw: string | undefined) {
  if (!raw) return null;
  if (raw.toUpperCase() === 'D') return 127;
  const bits = [...raw.replace(/^x/i, '')].reduce((mask, d) => mask | 1 << (Number(d) - 1), 0);
  return /^x/i.test(raw) ? 127 ^ bits : bits;
}
const clock = (s: string) => `${s.slice(0, 2)}:${s.slice(2)}`;
function common(info: AirlineInfo, evidence: string) {
  return { airlineCode: info.code, airlineName: info.name, confidence: 'medium', evidence: evidence.slice(0, 640), isWidebody: true,
    flightNo: null, departureTime: null, arrivalTime: null, arrivalDayOffset: null } as const;
}
function rowWindows(scope: Window[], note: string, origin: string, days: string | undefined, ctx: Context) {
  for (const [,q] of note.matchAll(/\(([^()]*)\)/g)) {
    const loc = q.match(/^(.+?)\s+(?=\d{2}[A-Z]{3}\d{2})/);
    if (loc && resolveAirport(loc[1])) return resolveAirport(loc[1])?.iata === origin ? windows(q,ctx.period,ctx.published) ?? [] : scope.slice(0,1);
    const change = q.match(/^(\d+) weekly from (\d{2}[A-Z]{3}\d{2})/i);
    const mask = operatingDays(days && /^(?:D|x?[1-7]+)$/i.test(days) ? days : undefined);
    if (change && mask && mask.toString(2).replaceAll('0','').length === +change[1]) {
      const start = parseDate(change[2]);
      if (start) return scope.filter(d => d.validTo >= start).map(d => ({...d,validFrom: d.validFrom < start ? start : d.validFrom}));
    }
  }
  return scope;
}
type Context = { title: string; info: AirlineInfo | null; published: string; period: Window | null; titleEquipment: string };
function timetable(line: string, ctx: Context, scope: Window[], note: string): ParsedClaim[] {
  const start = rowStart.exec(line)!;
  const info = operator.test(note + ' ' + line + ' ' + ctx.title) ? AIRLINES_BY_CODE.HA : resolveAirline(start[1]) ?? ctx.info;
  if (!info) return [];
  const path = line.slice(start[0].length - 1);
  const hops = [...path.matchAll(/[-–—]\s*(\d{4})([+-]1)?([A-Z]{3})(\d{4})?/g)];
  if (!hops.length) return [];
  const last = hops[hops.length - 1], tail = path.slice(last.index! + last[0].length).trim();
  const [type, days] = tail.split(/\s+/), rowType = normalizeAircraft(type);
  // A narrowbody row can delimit the withdrawn days when prose explicitly names the outgoing type.
  const outgoing = !rowType && isNarrowbody(type) && equipment(note,'').find(t => t.action === 'withdraw');
  const spec = rowType ?? (outgoing ? WIDEBODY_SPECS[outgoing.aircraftCode] : null);
  if (!spec || isFreighter(tail) || /\bferry\b/i.test(note)) return [];
  const dates = windows(tail, ctx.period, ctx.published) ?? rowWindows(scope,note,start[3],days,ctx);
  const mask = operatingDays(days && /^(?:D|x?[1-7]+)$/i.test(days) ? days : undefined);
  let origin = start[3], dep: string | undefined = start[4], offset = 0;
  const claims: ParsedClaim[] = [];
  for (const hop of hops) {
    const [, arr, delta, dest, nextDep] = hop, endOffset = Number(delta ?? 0);
    const a = resolveAirport(origin), b = resolveAirport(dest);
    if (a && b && a !== b && dep && +dep < 2400 && +dep.slice(2) < 60 && +arr < 2400 && +arr.slice(2) < 60) for (const date of dates) {
      const from = shift(date.validFrom, offset), to = shift(date.validTo, offset);
      const rotated = mask && (offset ? ((mask << ((offset+7)%7)) | (mask >> (7-(offset+7)%7))) & 127 : mask);
      claims.push({ ...common(info, [line, note].filter(Boolean).join(' | ')), ...date, validFrom: from, validTo: to,
        origin: a.iata, destination: b.iata, flightNo: start[1]+start[2], departureTime: clock(dep), arrivalTime: clock(arr),
        arrivalDayOffset: endOffset-offset, aircraftCode: spec.code, aircraftRaw: outgoing ? outgoing.aircraftRaw : type, confidence: 'high',
        dayMask: rotated ?? (from === to ? 1 << weekday(from) : null), frequencyText: mask === 127 ? 'daily' : null,
        action: outgoing || removal.test(note) || removal.test(tail) || removal.test(ctx.title) ? 'withdraw' : 'add' });
    }
    origin = dest; dep = nextDep; offset = endOffset;
  }
  return claims.filter(c => c.dayMask !== 0);
}
function prose(pair: Pair | null, line: string, scope: Window[], ctx: Context): ParsedClaim[] {
  if (!pair || !scope.length) return [];
  const number = [...line.matchAll(/\b([A-Z][A-Z0-9])(\d{1,4})(?:\s*\/\s*(?:[A-Z]{2})?(\d{1,4}))?\b/g)].find(m => resolveAirline(m[1]));
  const info = operator.test(line + ' ' + ctx.title) ? AIRLINES_BY_CODE.HA : ctx.info ?? resolveAirline(number?.[1] ?? '');
  if (!info || /\b(?:last served|last operated|previously planned)\b/i.test(line.slice(0, 25))) return [];
  const types = equipment(line, ctx.titleEquipment);
  if (removal.test(ctx.title) && !/\b(?:adds?|resumes?|launches?)\b/i.test(line)) for (const type of types) type.action = 'withdraw';
  if (!types.length && removal.test(line) && !isNarrowbody(line) && !/\b(?:Embraer|Boeing 73\d|Airbus A32\d|CRJ|Dash 8)\b/i.test(line) && !isFreighter(line)) {
    return pair.flatMap((o,i) => scope.map(d => ({ ...common(info,line), ...d, origin:o, destination:pair[1-i],
      action:'withdraw', aircraftCode:null, aircraftRaw:null, isWidebody:null, dayMask:null, frequencyText:null })));
  }
  const frequencyText = line.match(/\b(?:\d+\s+(?:daily|weekly)|daily|once a day)\b/i)?.[0] ?? null;
  return types.flatMap(type => scope.flatMap(d => pair.flatMap((o,i) => {
    if (i && (/\bone[- ]way\b/i.test(line+' '+ctx.title) || /\bfrom [A-Z][^,.;]{1,40} to [A-Z]/.test(line))) return [];
    const f = number && resolveAirline(number[1]) && (i ? number[3] : number[2]);
    return [{ ...common(info,line), ...type, ...d, origin:o, destination:pair[1-i], flightNo:f ? number![1]+f : null,
      dayMask: frequencyText && /daily|once a day/i.test(frequencyText) ? 127 : null, frequencyText }];
  })));
}
type Section = { pair: Pair | null; lines: string[] };
function sections(lines: string[], title: string) {
  const blocks: Section[] = [{ pair: routeHeader(title)?.pair ?? null, lines: [] }];
  for (const line of lines) {
    const header = !rowStart.test(line) && routeHeader(line);
    if (header) blocks.push({ pair: header.pair, lines: [] });
    blocks[blocks.length-1].lines.push(line);
  }
  return blocks;
}
// Calendar tables can put the month and numbered operating dates on separate lines.
function calendarLines(lines: string[], period: Window | null) {
  const result: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^(Jan\w*|Feb\w*|Mar(?:ch)?|Apr\w*|May|Jun\w*|Jul\w*|Aug\w*|Sep\w*|Oct\w*|Nov\w*|Dec\w*)\s*(20\d\d)?\s*(?::|–|-)?\s*((?:\d{1,2}[ ,;/&]+)*\d{1,2})?$/i.exec(lines[i]);
    if (!m) { result.push(lines[i]); continue; }
    const days = m[3] ?? (/^(?:\d{1,2}[ ,;/&]+)*\d{1,2}$/.test(lines[i+1] ?? '') ? lines[++i] : null);
    if (!days) { result.push(lines[i]); continue; }
    const month = months.indexOf(m[1].slice(0,3).toUpperCase());
    const year = m[2] ? +m[2] : period && +period.validFrom.slice(0,4) + Number(month + 1 < +period.validFrom.slice(5,7));
    if (!year) continue;
    for (const day of days.match(/\d+/g)!) {
      const date = utc(year,month,+day);
      if (+date.slice(-2) === +day && (m[2] || period && period.validFrom <= date && date <= period.validTo))
        result.push(`${day.padStart(2,'0')}${months[month]}${String(year).slice(-2)}`);
    }
  }
  return result;
}
function parseSection(section: Section, ctx: Context): ParsedClaim[] {
  const hasRows = section.lines.some(s => rowStart.test(s)), claims: ParsedClaim[] = [];
  let scope = ctx.period ? [ctx.period] : [], note = '', header = '', datedSubsection = false;
  let previousDateHeading = false;
  const flightWindows = new Map<string, Window[]>();
  for (const line of calendarLines(section.lines, ctx.period)) {
    if (rowStart.test(line)) { claims.push(...timetable(line, ctx, scope, note)); previousDateHeading = false; continue; }
    const text = line.replace(/\(last (?:served|operated).*?\)/gi, '');
    const heading = /^(?:\d{2}[A-Z]{3}\d{2}|eff |from |until )/i.test(text);
    const dated = windows(text, ctx.period, ctx.published);
    if (dated && heading && !hasRows) {
      if (datedSubsection) claims.push(...prose(section.pair, note, scope, ctx));
      note = header; datedSubsection = true;
    }
    // In Hawaii roundups the printed timetable covers only the later, reduced frequency.
    const reduction = hasRows && text.match(/\bdaily\b[^()]*\(\d+ weekly from (\d{2}[A-Z]{3}\d{2})/i);
    if (reduction && dated?.length === 1) {
      const start = parseDate(reduction[1]);
      if (start && start > dated[0].validFrom && start <= dated[0].validTo)
        claims.push(...prose(section.pair,text,[{...dated[0],validTo:shift(start,-1)}],ctx));
    }
    if (dated) scope = hasRows && heading && previousDateHeading ? [...scope,...dated] : dated;
    else { const period = season(text); if (period && !note) scope = [period]; }
    previousDateHeading = /^\d{2}[A-Z]{3}\d{2}$/i.test(text);
    if (!header && section.pair && !heading) {
      header = text.split(/\s+(?=(?:eff |\d{2}[A-Z]{3}\d{2}))/i)[0];
      datedSubsection = !!dated;
    }
    if (hasRows && /\bis served by\b/i.test(text)) {
      for (const clause of text.split(/,|\. /)) {
        const no = clause.match(/^\s*([A-Z0-9]{2}\d+)\b/), dates = windows(clause, ctx.period, ctx.published);
        if (no && dates) flightWindows.set(no[1], dates);
      }
    }
    note = [note, text].filter(Boolean).join(' ');
  }
  if (!hasRows && note) return [...claims,...prose(section.pair, note, scope, ctx)];
  return claims.flatMap(c => flightWindows.get(c.flightNo!)?.map(d => ({ ...c,...d })) ?? [c]);
}
export function parseAeroRoutesArticle(input: Input): ParsedClaim[] {
  if (/code[- ]?share/i.test([input.title,...input.categories ?? []].join(' ')) || isFreighter(input.title)) return [];
  const published = new Date(input.publishedAt);
  if (!Number.isFinite(published.getTime())) return [];
  const lines = clean(input.htmlBody), blocks = sections(lines,input.title);
  const titleTypes = extractWidebodiesFromText(input.title), titlePeriod = season(input.title);
  const ctx: Context = { title: input.title, info: carrier(input.title) ?? input.tags?.map(resolveAirline).find(Boolean) ?? null,
    published: published.toISOString().slice(0,10), titleEquipment: titleTypes.length === 1 ? titleTypes[0].matched : '',
    period: titlePeriod ?? season(lines[0] ?? '') };
  // Carry only article-level periods from the introduction, never a previous route's dates.
  if (!blocks[0].pair && blocks.length > 1 && blocks[0].lines.length) {
    const intro = blocks[0].lines.join(' '), dates = windows(intro,ctx.period,ctx.published);
    if (dates?.length === 1 && dates[0].validFrom !== dates[0].validTo && !rowStart.test(intro)) ctx.period = dates[0];
    if (!ctx.titleEquipment && !isNarrowbody(intro) && /\b(?:following|selected|listed below)\b/i.test(intro)) {
      const types = extractWidebodiesFromText(intro);
      if (types.length && types.every(t => t.code === types[0].code)) ctx.titleEquipment = types[0].matched;
    }
  }
  const claims = blocks.flatMap(b => parseSection(b,ctx));
  return [...new Map(claims.map(c => [JSON.stringify(c),c])).values()];
}

function hash(text: string) {
  let h = 0xcbf29ce484222325n;
  for (let i=0; i<text.length; i++) h = BigInt.asUintN(64,(h ^ BigInt(text.charCodeAt(i))) * 0x100000001b3n);
  return h.toString(16).padStart(16,'0');
}
function flightId(f: ReconciledFlight) {
  return hash(JSON.stringify([f.routeId,f.flightNo,f.departureTime,f.arrivalTime,f.arrivalDayOffset,f.validFrom,f.validTo,f.dayMask,f.aircraftCode]));
}
function subtract(f: ReconciledFlight, c: ParsedClaim): ReconciledFlight[] {
  const otherType = c.aircraftCode && c.aircraftCode !== f.aircraftCode && c.aircraftCode !== f.aircraftFamily.slice(-3);
  if (c.flightNo && f.flightNo !== c.flightNo || c.action === 'withdraw' && otherType || c.validFrom! > f.validTo || c.validTo! < f.validFrom ||
      (f.dayMask && c.dayMask && !(f.dayMask & c.dayMask))) return [f];
  const slices = [];
  if (f.validFrom < c.validFrom!) slices.push({ ...f,validTo:shift(c.validFrom!,-1) });
  const remaining = f.dayMask && c.dayMask && (f.dayMask & ~c.dayMask);
  if (remaining) slices.push({ ...f, dayMask:remaining, frequencyText:null,
    validFrom:f.validFrom > c.validFrom! ? f.validFrom : c.validFrom!, validTo:f.validTo < c.validTo! ? f.validTo : c.validTo! });
  if (f.validTo > c.validTo!) slices.push({ ...f,validFrom:shift(c.validTo!,1) });
  return slices;
}
function makeFlight(c: ParsedClaim, a: ArticleRecord, routeId: string): ReconciledFlight | null {
  const spec = WIDEBODY_SPECS[c.aircraftCode ?? ''];
  if (!spec || !c.validFrom || !c.validTo || c.isWidebody !== true) return null;
  const cabin = getCabinProfile(c.airlineCode,spec.code,c.evidence+' '+a.title);
  return { id:'',routeId,articleId:a.id,articleUrl:a.canonicalUrl,articlePublishedAt:a.publishedAt,
    validFrom:c.validFrom,validTo:c.validTo,datePrecision:c.datePrecision,flightNo:c.flightNo,departureTime:c.departureTime,
    arrivalTime:c.arrivalTime,arrivalDayOffset:c.arrivalDayOffset,dayMask:c.dayMask,frequencyText:c.frequencyText,
    aircraftCode:spec.code,aircraftName:spec.name,aircraftFamily:spec.family,cabinProfileId:cabin.id,cabinTier:cabin.tier,
    cabinRating:cabin.rating,isLieFlat:cabin.isLieFlat,hasSuiteDoor:cabin.hasSuiteDoor,confidence:c.confidence,evidence:c.evidence };
}
export function reconcileClaims(articles: ArticleRecord[]): { routes: ReconciledRoute[]; flights: ReconciledFlight[] } {
  const routes = new Map<string,ReconciledRoute>(), byRoute = new Map<string,ReconciledFlight[]>();
  const ordered = [...articles].sort((a,b) => Date.parse(a.publishedAt)-Date.parse(b.publishedAt) ||
    Date.parse(a.revisedAt)-Date.parse(b.revisedAt) || a.id.localeCompare(b.id));
  for (const article of ordered) for (const c of article.claims) {
    const a = AIRPORTS_BY_IATA[c.origin], b = AIRPORTS_BY_IATA[c.destination], info = AIRLINES_BY_CODE[c.airlineCode];
    if (!a || !b || !info || a===b || !c.validFrom || !c.validTo || c.validFrom > c.validTo) continue;
    const id = `${info.code}:${a.iata}-${b.iata}`;
    let group = byRoute.get(id) ?? [];
    group = group.flatMap(f => c.action !== 'add' || c.flightNo && f.articleId !== article.id && f.flightNo === c.flightNo ? subtract(f,c) : [f]);
    if (c.action !== 'withdraw') {
      const flight = makeFlight(c,article,id);
      if (flight) group.push(flight);
    }
    byRoute.set(id,group);
    if (!group.length) { routes.delete(id); continue; }
    routes.set(id,{ id,airlineCode:info.code,airlineName:info.name,origin:a.iata,destination:b.iata,distanceKm:greatCircleDistanceKm(a,b),
      originRegion:a.region,destinationRegion:b.region,isFifthFreedom:!info.isNorthAmericaCarrier,updatedAt:article.revisedAt });
  }
  const flights = new Map<string,ReconciledFlight>();
  for (const group of byRoute.values()) for (const flight of group) {
    const id = flightId(flight); flights.set(id,{...flight,id});
  }
  const byId = (a:{id:string},b:{id:string}) => a.id.localeCompare(b.id);
  return { routes:[...routes.values()].sort(byId), flights:[...flights.values()].sort(byId) };
}
