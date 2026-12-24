// Names of colours, and mixes of them, as the css a canvas takes.
import { QUIET, themes } from './theme.js';

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const parseHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

/** hex to OKLab: equal steps look equal, so a mix of two colours never turns muddy. */
function toOklab(hex) {
  const [r, g, b] = parseHex(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.max(0, Math.min(255, Math.round(toGamma(Math.max(0, v)) * 255))));
}

const cssByColours = new WeakMap();

/**
 * A colour name, a mix '(a~b~p)' or a see-through '(a/alpha)' to css; quiet 0..1 sinks it towards
 * the ground.
 */
export function resolve(name, colours, quiet) {
  if (!cssByColours.has(colours)) cssByColours.set(colours, new Map());
  const known = cssByColours.get(colours);
  const key = quiet ? `${name}|${quiet}` : name;
  if (!known.has(key)) known.set(key, css(name, colours, quiet));
  return known.get(key);
}

function css(name, colours, quiet) {
  const keep = colours === themes.paper.colours ? QUIET.paper : QUIET.night;
  const [bright, alpha] = mixedColour(name, colours);
  const ground = toOklab(colours.ground);
  const q = quiet * (1 - keep);
  const [r, g, b] = fromOklab(bright.map((x, i) => x + (ground[i] - x) * q));
  return alpha === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${alpha})`;
}

/** The OKLab colour and the alpha behind a name, however deep it is mixed. */
function mixedColour(name, colours) {
  if (name[0] !== '(') {
    if (!colours[name]) {
      const known = Object.keys(colours);
      const error = new Error(`pen: unknown colour '${name}'; there is: ${known.join(', ')}`);
      throw Object.assign(error, { unknown: name, known });
    }
    return [toOklab(colours[name]), 1];
  }
  const s = name.slice(1, -1);
  const cut = signsAt(s);
  const [a, x] = mixedColour(s.slice(0, cut[0]), colours);
  if (s[cut[0]] === '/') return [a, Math.round(x * +s.slice(cut[0] + 1) * 1000) / 1000];
  const [b, y] = mixedColour(s.slice(cut[0] + 1, cut[1]), colours);
  const p = +s.slice(cut[1] + 1);
  return [a.map((v, i) => v + (b[i] - v) * p), Math.round((x + (y - x) * p) * 1000) / 1000];
}

function signsAt(s) {
  const out = [];
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth--;
    else if (!depth && (s[i] === '~' || s[i] === '/')) out.push(i);
  }
  return out;
}
