// The patient's summary travels inside the QR code link, so no server
// or database is needed and nothing about the patient is stored anywhere.

function toB64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64Url(b64) {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// Summary shape:
// { lang, name, token, date, meds:[{name, times:['morning'...], food:'after'|'before'|null, days}],
//   extra:[string], followUp:number|null, allergy:string|null, voice:string }
export function encodeSummary(s) {
  return toB64Url(JSON.stringify(s));
}

export function summaryUrl(s) {
  const base = location.origin && location.origin !== 'null' ? location.origin + location.pathname : 'https://dubhashi.app/';
  return `${base}?s=${encodeSummary(s)}`;
}

export function readSummaryFromUrl() {
  try {
    const v = new URLSearchParams(location.search).get('s');
    return v ? JSON.parse(fromB64Url(v)) : null;
  } catch {
    return null;
  }
}
