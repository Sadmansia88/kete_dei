/** "Chrome · Android" from a browser's own description of itself. A hint for people, not proof: it can be faked. */
export function describeDevice(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const pick = (rules: [RegExp, string][]) => rules.find(([r]) => r.test(userAgent))?.[1];
  const browser = pick([[/Edg/, 'Edge'], [/OPR|Opera/, 'Opera'], [/SamsungBrowser/, 'Samsung Internet'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari'], [/okhttp|CFNetwork|Expo/, 'Kete Dei app']]);
  const system = pick([[/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android|okhttp/, 'Android'], [/CFNetwork/, 'iPhone'], [/Windows/, 'Windows'], [/Mac OS X/, 'Mac'], [/CrOS/, 'ChromeOS'], [/Linux/, 'Linux']]);
  return [browser, system].filter(Boolean).join(' · ') || null;
}
