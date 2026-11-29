// Picks prescription details out of the English version of what the doctor said.
// Simple rules on purpose: predictable, testable, and it never invents a value.
// If something is unclear, it is left out and the read-back asks the doctor.

const NUM = { one: 1, once: 1, two: 2, twice: 2, three: 3, thrice: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, fourteen: 14 };
const STOP = new Set(['take', 'takes', 'give', 'start', 'use', 'tablet', 'tablets', 'tab', 'syrup', 'capsule', 'this', 'with', 'have']);
const toNum = (w) => (/^\d+$/.test(w) ? Number(w) : NUM[w.toLowerCase()] ?? null);

export function extractPrescription(en) {
  const text = (en || '').replace(/\s+/g, ' ');
  const out = {};

  const med = text.match(/\b([A-Za-z][A-Za-z-]{3,}(?:\s[A-Za-z][A-Za-z-]{3,})?)\s*(\d{1,4})\s?(mg|ml|mcg|g)\b/i);
  if (med) {
    const name = med[1].split(' ').filter((w) => !STOP.has(w.toLowerCase())).map(cap).join(' ');
    if (name) out.medicine = `${name} ${med[2]} ${med[3].toLowerCase()}`;
  }

  const freq = text.match(/\b(once|twice|thrice|one time|two times|three times|four times|\d\s?times)\s(?:a|per|in a|each)\s?day\b/i);
  if (freq) {
    const w = freq[1].toLowerCase().replace(/\s?times?/, '').trim();
    out.perDay = toNum(w === 'one' ? 'one' : w);
  }

  const food = text.match(/\b(after|before)\s(?:food|meals?|eating|lunch|dinner)\b/i);
  if (food) out.food = food[1].toLowerCase();

  const days = text.match(/\bfor\s(\d{1,2}|one|two|three|four|five|six|seven|ten|fourteen)\s(days?|weeks?)\b/i);
  if (days) out.days = toNum(days[1]) * (/week/i.test(days[2]) ? 7 : 1);

  const fu = text.match(/\b(?:come back|return|come again|follow[- ]?up|review|visit again)\b.{0,40}?\b(\d{1,2}|one|two|three|four|five|seven|ten)\s(days?|weeks?)\b/i)
    || text.match(/\b(?:in|after)\s(\d{1,2}|one|two|three|four|five|seven|ten)\s(days?|weeks?)\b.{0,40}?\b(?:come back|return|come again|visit)\b/i);
  if (fu) out.followUp = toNum(fu[1]) * (/week/i.test(fu[2]) ? 7 : 1);

  return out.medicine ? out : null;
}

export function extractAllergy(en) {
  const m = (en || '').match(/\ballerg\w*\s(?:to\s|from\s|with\s)?([A-Za-z][A-Za-z-]{2,})/i);
  return m ? cap(m[1]) : null;
}

export function extractRegistration(en) {
  const t = en || '';
  const name = t.match(/\b(?:my name is|i am called|name is|this is)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/i);
  const age = t.match(/\b(\d{1,2})\s?(?:years?|yrs?)\b/i) || t.match(/\bage(?:d| is)?\s(\d{1,2})\b/i);
  return { name: name ? name[1].split(' ').map(cap).join(' ') : '', age: age ? age[1] : '' };
}

export function timesOfDay(perDay) {
  if (perDay === 1) return ['night'];
  if (perDay === 2) return ['morning', 'night'];
  if (perDay >= 3) return ['morning', 'afternoon', 'night'];
  return [];
}

// English sentence the app reads back; it is then translated for the patient.
export function readbackEnglish(p) {
  const bits = [p.medicine];
  if (p.perDay) bits.push(`${p.perDay} ${p.perDay === 1 ? 'time' : 'times'} a day`);
  if (p.food) bits.push(`${p.food} food`);
  if (p.days) bits.push(`for ${p.days} days`);
  return bits.join(', ') + '.';
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s;
}
