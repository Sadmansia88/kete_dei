const { readFileSync } = require('node:fs');

// The colours come from the web's theme file. Phones follow the system setting, so its .dark block becomes a media query here.
const css = readFileSync(require.resolve('@ketedei/ui/theme.css'), 'utf8');
const block = (selector) => {
  const body = css.split(`${selector} {`)[1]?.split('}')[0];
  if (!body) throw new Error(`No ${selector} block in the shared theme`);
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
};
const light = block(':root');
const dark = block('.dark');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'media',
  content: ['./app/**/*.tsx', './components/**/*.tsx'],
  presets: [require('nativewind/preset')],
  theme: { extend: { colors: Object.fromEntries(Object.keys(light).map((name) => [name.slice(2), `var(${name})`])) } },
  plugins: [({ addBase }) => addBase({ ':root': light, '@media (prefers-color-scheme: dark)': { ':root': dark } })],
};
