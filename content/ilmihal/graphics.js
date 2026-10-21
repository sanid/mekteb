/* SVG illustration library. Every entry is a function returning an SVG string.
   Figures are intentionally faceless, in the style common to children's Ilmihals. */
(function () {
  const C = {
    green: '#2f9e5a', teal: '#1ba39c', blue: '#3b9ae1', sky: '#8fd0ff', water: '#5bb8f5', navy: '#27365f',
    gold: '#e9b949', goldD: '#c9932a', orange: '#f08a3c', coral: '#ff7a59', pink: '#e8618c', violet: '#7c5cd6',
    sand: '#f3e3c3', sandD: '#e2c99a', skin: '#f1c7a1', skinD: '#dfa97f', white: '#ffffff', ink: '#2b2a3a',
    grey: '#c9cbd6', greyL: '#eef0f5', brown: '#9b6a43', red: '#e2574c', cloth: '#4f7cd6', clothD: '#3a62b5',
  };
  const S = (window.SVG = {});
  const svg = (vb, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" ${extra}>${body}</svg>`;
  const t = (o, v) => (o && o.tx ? o.tx(v) : Array.isArray(v) ? v[1] : v);

  /* ===================== ICONS (64×64) ===================== */
  const I = (body) => svg('0 0 64 64', body);

  // eight-pointed star (two interlocked squares, as in the Rub el Hizb)
  const octagram = (cx, cy, R) => { const r = (R * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8); return Array.from({ length: 16 }, (_, i) => { const a = (i * Math.PI) / 8 - Math.PI / 2; const q = i % 2 ? r : R; return `${(cx + q * Math.cos(a)).toFixed(2)},${(cy + q * Math.sin(a)).toFixed(2)}`; }).join(' '); };
  S.star = () => I(`<polygon points="${octagram(32, 32, 28)}" fill="${C.gold}" stroke="${C.goldD}" stroke-width="2.5" stroke-linejoin="round"/><polygon points="${octagram(32, 32, 17)}" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/><circle cx="32" cy="32" r="5.5" fill="#fff"/>`);
  S.bulb = () => I(`<path d="M32 6c-10.5 0-18 8-18 17.5 0 6.6 3.6 10.6 6.6 14 2 2.3 3.4 4.6 3.4 7.5h16c0-2.9 1.4-5.2 3.4-7.5 3-3.4 6.6-7.4 6.6-14C50 14 42.5 6 32 6z" fill="${C.gold}"/><rect x="24" y="47" width="16" height="5" rx="2.5" fill="${C.grey}"/><rect x="26" y="53" width="12" height="5" rx="2.5" fill="${C.grey}"/><path d="M25 22c1-5 4-8 8-9" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".8"/>`);
  S.lantern = () => I(`<path d="M32 3v6" stroke="${C.goldD}" stroke-width="3" stroke-linecap="round"/><path d="M22 14h20l-3-5H25z" fill="${C.goldD}"/><path d="M20 14h24l3 30H17z" fill="${C.gold}"/><path d="M26 18h12l1.6 22H24.4z" fill="#fff3c4"/><path d="M32 24c3 4 3 7 0 11-3-4-3-7 0-11z" fill="${C.orange}"/><path d="M15 44h34l-4 8H19z" fill="${C.goldD}"/><rect x="26" y="52" width="12" height="5" rx="2" fill="${C.goldD}"/>`);
  S.book = () => I(`<path d="M6 14c9-3 18-2 26 4v38c-8-6-17-7-26-4z" fill="${C.green}"/><path d="M58 14c-9-3-18-2-26 4v38c8-6 17-7 26-4z" fill="#3cb36c"/><path d="M10 18c6-1.5 12-.8 18 2.5M10 25c6-1.5 12-.8 18 2.5M10 32c6-1.5 12-.8 18 2.5" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55"/><path d="M45 22l2 4.3 4.7.6-3.4 3.3.9 4.6-4.2-2.3-4.2 2.3.9-4.6-3.4-3.3 4.7-.6z" fill="${C.gold}"/>`);
  S.warn = () => I(`<path d="M32 7L4 55h56z" fill="${C.coral}" stroke="#d65a3c" stroke-width="3" stroke-linejoin="round"/><rect x="29" y="22" width="6" height="18" rx="3" fill="#fff"/><circle cx="32" cy="47" r="3.5" fill="#fff"/>`);
  S.question = () => I(`<circle cx="32" cy="32" r="27" fill="${C.violet}"/><path d="M24 25c0-5 3.8-8.5 8.5-8.5S41 19.8 41 24.5c0 6.5-8 6.5-8 13" stroke="#fff" stroke-width="5.5" stroke-linecap="round" fill="none"/><circle cx="33" cy="46" r="3.6" fill="#fff"/>`);
  S.play = () => I(`<circle cx="32" cy="32" r="28" fill="currentColor"/><path d="M26 19l19 13-19 13z" fill="#fff"/>`);
  S.pause = () => I(`<circle cx="32" cy="32" r="28" fill="currentColor"/><rect x="22" y="19" width="7" height="26" rx="2" fill="#fff"/><rect x="35" y="19" width="7" height="26" rx="2" fill="#fff"/>`);
  S.mosque = () => I(`<rect x="8" y="12" width="6" height="44" rx="2" fill="${C.teal}"/><path d="M11 4l3 8H8z" fill="${C.gold}"/><path d="M18 38c0-11 6-18 14-22 8 4 14 11 14 22z" fill="${C.green}"/><path d="M32 8v8" stroke="${C.gold}" stroke-width="2.5"/><circle cx="32" cy="7" r="2.5" fill="${C.gold}"/><rect x="16" y="36" width="32" height="20" fill="#43b874"/><path d="M28 56V46a4 4 0 018 0v10z" fill="${C.navy}"/><rect x="50" y="12" width="6" height="44" rx="2" fill="${C.teal}"/><path d="M53 4l3 8h-6z" fill="${C.gold}"/><rect x="4" y="55" width="56" height="4" rx="2" fill="${C.sandD}"/>`);
  S.kaaba = () => I(`<path d="M10 20l22-9 22 9v30l-22 9-22-9z" fill="#22222e"/><path d="M10 20l22 9 22-9" fill="none" stroke="#3a3a4a" stroke-width="1.5"/><path d="M32 29v30" stroke="#3a3a4a" stroke-width="1.5"/><path d="M10 26l22 9 22-9v5l-22 9-22-9z" fill="${C.gold}"/><path d="M38 41l7-3v14l-7 3z" fill="${C.goldD}"/>`);
  S.moon = () => I(`<path d="M40 8a24 24 0 100 48A31 31 0 0140 8z" fill="${C.gold}"/><path d="M48 18l1.8 3.8 4.2.5-3.1 2.9.8 4.1-3.7-2-3.7 2 .8-4.1-3.1-2.9 4.2-.5z" fill="${C.gold}"/>`);
  S.drop = () => I(`<path d="M32 5C24 19 13 29 13 40a19 19 0 0038 0C51 29 40 19 32 5z" fill="${C.water}"/><path d="M23 40c0 5 3.5 9 8 10" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".75"/>`);
  S.hands = () => I(`<path d="M30 56V30c0-3-1-6-3-8l-9-10c-2-2-5 0-4 2.6L19 26l-6-6c-2-2-5 .5-3.5 3L18 37c2 4 4 7 7 9l2 10z" fill="${C.skin}" stroke="${C.skinD}" stroke-width="2" stroke-linejoin="round"/><path d="M34 56V30c0-3 1-6 3-8l9-10c2-2 5 0 4 2.6L45 26l6-6c2-2 5 .5 3.5 3L46 37c-2 4-4 7-7 9l-2 10z" fill="${C.skin}" stroke="${C.skinD}" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="9" r="3" fill="${C.gold}"/><circle cx="22" cy="5" r="1.8" fill="${C.gold}"/><circle cx="42" cy="5" r="1.8" fill="${C.gold}"/>`);
  S.heart = () => I(`<path d="M32 56S6 41 6 22c0-8 6-14 13.5-14 5.4 0 10 3.3 12.5 8 2.5-4.7 7.1-8 12.5-8C52 8 58 14 58 22c0 19-26 34-26 34z" fill="${C.pink}"/><path d="M15 20c0-3 2-6 5-6" stroke="#fff" stroke-width="3.5" stroke-linecap="round" fill="none" opacity=".7"/>`);
  S.sun = () => I(`<circle cx="32" cy="32" r="13" fill="${C.gold}"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="30" y="4" width="4" height="10" rx="2" fill="${C.orange}" transform="rotate(${a} 32 32)"/>`).join('')}`);
  S.calendar = () => I(`<rect x="7" y="11" width="50" height="46" rx="7" fill="#fff" stroke="${C.blue}" stroke-width="3"/><path d="M7 18a7 7 0 017-7h36a7 7 0 017 7v6H7z" fill="${C.blue}"/><rect x="18" y="5" width="5" height="12" rx="2.5" fill="${C.navy}"/><rect x="41" y="5" width="5" height="12" rx="2.5" fill="${C.navy}"/><path d="M38 31a9 9 0 100 18 12 12 0 010-18z" fill="${C.gold}"/><g fill="${C.grey}"><circle cx="17" cy="33" r="2.5"/><circle cx="26" cy="33" r="2.5"/><circle cx="17" cy="42" r="2.5"/><circle cx="26" cy="42" r="2.5"/><circle cx="17" cy="51" r="2.5"/></g>`);
  S.wings = () => I(`<path d="M30 30C24 14 12 10 4 12c3 4 4 8 3 11 3 0 6 1 8 3-3 0-5 1-7 3 4 1 7 3 9 6-2 0-4 1-5 3 6 1 12 2 18-8z" fill="#fff" stroke="${C.sky}" stroke-width="2.5" stroke-linejoin="round"/><path d="M34 30c6-16 18-20 26-18-3 4-4 8-3 11-3 0-6 1-8 3 3 0 5 1 7 3-4 1-7 3-9 6 2 0 4 1 5 3-6 1-12 2-18-8z" fill="#fff" stroke="${C.sky}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="32" r="5" fill="${C.gold}"/><path d="M20 52c8 4 16 4 24 0" stroke="${C.gold}" stroke-width="3" stroke-linecap="round" fill="none"/>`);
  S.scrolls = () => I(`<rect x="8" y="12" width="10" height="42" rx="2" fill="${C.violet}"/><rect x="20" y="8" width="10" height="46" rx="2" fill="${C.blue}"/><rect x="32" y="14" width="10" height="40" rx="2" fill="${C.orange}"/><rect x="44" y="6" width="12" height="48" rx="2" fill="${C.green}"/><path d="M47 24l2.5 2.5L54 22" stroke="${C.gold}" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="4" y="54" width="56" height="5" rx="2" fill="${C.brown}"/>`);
  S.messenger = () => I(`<path d="M10 52c2-14 10-26 22-26s20 12 22 26z" fill="${C.sand}"/><path d="M32 8l2.6 7.4h7.8l-6.3 4.6 2.4 7.5L32 22.8l-6.5 4.7 2.4-7.5-6.3-4.6h7.8z" fill="${C.gold}"/><path d="M4 56h56" stroke="${C.sandD}" stroke-width="4" stroke-linecap="round"/><path d="M20 40l4 3M44 40l-4 3M32 34v5" stroke="${C.goldD}" stroke-width="2.5" stroke-linecap="round"/>`);
  S.scale = () => I(`<path d="M32 8v44" stroke="${C.goldD}" stroke-width="4" stroke-linecap="round"/><path d="M12 16h40" stroke="${C.goldD}" stroke-width="4" stroke-linecap="round"/><path d="M12 16l-7 16h14zM52 16l-7 16h14z" fill="none" stroke="${C.goldD}" stroke-width="2"/><path d="M4 32a8 5 0 0016 0z" fill="${C.gold}"/><path d="M44 32a8 5 0 0016 0z" fill="${C.gold}"/><rect x="20" y="52" width="24" height="6" rx="3" fill="${C.goldD}"/><circle cx="32" cy="8" r="4" fill="${C.gold}"/>`);
  S.hourglass = () => I(`<rect x="12" y="5" width="40" height="6" rx="3" fill="${C.brown}"/><rect x="12" y="53" width="40" height="6" rx="3" fill="${C.brown}"/><path d="M17 11h30c0 12-11 15-11 21s11 9 11 21H17c0-12 11-15 11-21s-11-9-11-21z" fill="#e8f6ff" stroke="${C.sky}" stroke-width="2"/><path d="M22 16h20c-2 6-10 8-10 12-1-4-8-6-10-12zM20 50c1-7 12-9 12-14 0 5 11 7 12 14z" fill="${C.gold}"/>`);
  S.shahada = () => I(`<path d="M27 58V36l-6-6c-2-2-2-5 0-6.6 2-1.6 4.5-1 6 .6l1 1V9a4 4 0 018 0v18l8 2c3 .7 5 3.3 5 6.4V46c0 6-4 12-10 12z" fill="${C.skin}" stroke="${C.skinD}" stroke-width="2.2" stroke-linejoin="round"/><path d="M36 30v8M42 31v7" stroke="${C.skinD}" stroke-width="2" stroke-linecap="round"/><circle cx="48" cy="12" r="3" fill="${C.gold}"/><circle cx="54" cy="20" r="2" fill="${C.gold}"/>`);
  S.rug = () => I(`<rect x="12" y="4" width="40" height="56" rx="4" fill="${C.red}"/><rect x="16" y="8" width="32" height="48" rx="2" fill="none" stroke="${C.gold}" stroke-width="2"/><path d="M22 52V26c0-7 4.5-12 10-14 5.5 2 10 7 10 14v26z" fill="#b8392f"/><path d="M32 22l2 4h-4z" fill="${C.gold}"/><path d="M12 8h-4M12 16h-4M12 24h-4M12 32h-4M12 40h-4M12 48h-4M12 56h-4M52 8h4M52 16h4M52 24h4M52 32h4M52 40h4M52 48h4M52 56h4" stroke="${C.gold}" stroke-width="2" stroke-linecap="round"/>`);
  S.dates = () => I(`<ellipse cx="32" cy="48" rx="26" ry="9" fill="${C.sandD}"/><ellipse cx="32" cy="45" rx="26" ry="9" fill="#fff" stroke="${C.sandD}" stroke-width="2"/><ellipse cx="23" cy="41" rx="7" ry="4.5" fill="${C.brown}" transform="rotate(-20 23 41)"/><ellipse cx="35" cy="43" rx="7" ry="4.5" fill="#7d5233" transform="rotate(15 35 43)"/><ellipse cx="44" cy="39" rx="6.5" ry="4.2" fill="${C.brown}" transform="rotate(-10 44 39)"/><path d="M46 8a12 12 0 100 22 14 14 0 010-22z" fill="${C.gold}"/>`);
  S.coins = () => I(`<ellipse cx="22" cy="48" rx="15" ry="6" fill="${C.goldD}"/><rect x="7" y="38" width="30" height="10" fill="${C.goldD}"/><ellipse cx="22" cy="38" rx="15" ry="6" fill="${C.gold}"/><ellipse cx="22" cy="30" rx="15" ry="6" fill="${C.goldD}"/><rect x="7" y="22" width="30" height="8" fill="${C.goldD}"/><ellipse cx="22" cy="22" rx="15" ry="6" fill="${C.gold}"/><circle cx="45" cy="38" r="15" fill="${C.gold}" stroke="${C.goldD}" stroke-width="3"/><path d="M40 44l10-12" stroke="${C.goldD}" stroke-width="3" stroke-linecap="round"/><circle cx="40" cy="33" r="2.6" fill="${C.goldD}"/><circle cx="50" cy="43" r="2.6" fill="${C.goldD}"/>`);
  S.sheep = () => I(`<g fill="#fff" stroke="${C.grey}" stroke-width="2"><circle cx="20" cy="30" r="9"/><circle cx="31" cy="25" r="10"/><circle cx="42" cy="30" r="9"/><circle cx="26" cy="38" r="9"/><circle cx="38" cy="38" r="9"/></g><rect x="22" y="44" width="4" height="12" rx="2" fill="${C.ink}"/><rect x="36" y="44" width="4" height="12" rx="2" fill="${C.ink}"/><ellipse cx="52" cy="28" rx="7" ry="9" fill="${C.ink}"/><ellipse cx="47" cy="22" rx="4" ry="2.4" fill="${C.ink}" transform="rotate(-30 47 22)"/>`);
  S.family = () => I(`<path d="M8 30L32 10l24 20" fill="none" stroke="${C.coral}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 27v29h36V27L32 12z" fill="#ffe2d8"/><path d="M32 49s-10-6-10-13c0-3 2-5 5-5 2 0 4 1 5 3 1-2 3-3 5-3 3 0 5 2 5 5 0 7-10 13-10 13z" fill="${C.coral}"/>`);
  S.shield = () => I(`<path d="M32 4l22 8v17c0 14-9 24-22 31C19 53 10 43 10 29V12z" fill="${C.teal}"/><path d="M32 10l16 6v13c0 10-6 18-16 24z" fill="#3cc2b9"/><path d="M22 31l7 7 13-14" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`);
  S.plate = () => I(`<circle cx="32" cy="34" r="22" fill="#fff" stroke="${C.grey}" stroke-width="3"/><circle cx="32" cy="34" r="14" fill="${C.greyL}"/><path d="M6 8v14a4 4 0 008 0V8M10 8v48" stroke="${C.navy}" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M56 8c-5 3-6 10-6 16h6v32" stroke="${C.navy}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M25 34l5 5 9-10" stroke="${C.green}" stroke-width="4" stroke-linecap="round" fill="none"/>`);
  S.tasbih = () => I(`${Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * Math.PI * 2; return `<circle cx="${32 + Math.cos(a) * 20}" cy="${28 + Math.sin(a) * 20}" r="3.6" fill="${i % 11 === 0 ? C.gold : C.teal}"/>`; }).join('')}<path d="M32 48v6" stroke="${C.goldD}" stroke-width="3"/><path d="M28 54h8l2 6H26z" fill="${C.gold}"/>`);
  S.clock = () => I(`<circle cx="32" cy="32" r="26" fill="#fff" stroke="${C.blue}" stroke-width="4"/><path d="M32 16v16l11 7" stroke="${C.navy}" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="32" cy="32" r="3" fill="${C.coral}"/>`);
  S.tree = () => I(`<rect x="28" y="36" width="8" height="22" rx="3" fill="${C.brown}"/><circle cx="32" cy="24" r="16" fill="${C.green}"/><circle cx="20" cy="32" r="10" fill="#3cb36c"/><circle cx="44" cy="32" r="10" fill="#3cb36c"/><circle cx="26" cy="20" r="3" fill="${C.coral}"/><circle cx="40" cy="24" r="3" fill="${C.coral}"/><circle cx="32" cy="32" r="3" fill="${C.coral}"/>`);
  S.tap = () => I(`<path d="M8 22h22a8 8 0 018 8v4" stroke="${C.grey}" stroke-width="9" stroke-linecap="round" fill="none"/><rect x="18" y="10" width="6" height="10" rx="2" fill="${C.navy}"/><rect x="12" y="8" width="18" height="4" rx="2" fill="${C.navy}"/><path d="M38 40c-3 5-6 8-6 12a6 6 0 0012 0c0-4-3-7-6-12z" fill="${C.water}"/>`);
  S.people = () => I(`<circle cx="22" cy="18" r="8" fill="${C.skin}"/><path d="M8 54c0-12 6-22 14-22s14 10 14 22z" fill="${C.blue}"/><circle cx="43" cy="20" r="7" fill="${C.skin}"/><path d="M31 54c0-11 5-20 12-20s12 9 12 20z" fill="${C.pink}"/><path d="M36 15a7 7 0 0114 0v4c0-3-3-6-7-6s-7 3-7 6z" fill="${C.pink}"/>`);
  S.leaf = () => I(`<path d="M10 54C10 26 28 8 56 8c0 28-18 46-46 46z" fill="${C.green}"/><path d="M12 52C24 38 34 28 48 16" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`);
  S.paw = () => I(`<ellipse cx="32" cy="42" rx="13" ry="11" fill="${C.brown}"/><ellipse cx="16" cy="28" rx="5.5" ry="7" fill="${C.brown}"/><ellipse cx="26" cy="18" rx="5.5" ry="7" fill="${C.brown}"/><ellipse cx="38" cy="18" rx="5.5" ry="7" fill="${C.brown}"/><ellipse cx="48" cy="28" rx="5.5" ry="7" fill="${C.brown}"/>`);
  S.gift = () => I(`<rect x="8" y="24" width="48" height="12" rx="3" fill="${C.pink}"/><rect x="12" y="36" width="40" height="22" rx="3" fill="#f58aab"/><rect x="28" y="24" width="8" height="34" fill="${C.gold}"/><path d="M32 24c-4-10-16-12-16-4 0 4 8 4 16 4zM32 24c4-10 16-12 16-4 0 4-8 4-16 4z" fill="${C.gold}"/>`);
  S.pen = () => I(`<path d="M44 6l14 14-30 30-16 4 4-16z" fill="${C.blue}"/><path d="M16 38l10 10" stroke="#fff" stroke-width="2"/><path d="M12 54l4-16 10 10z" fill="${C.sand}"/><path d="M12 54l2-7 5 5z" fill="${C.ink}"/><path d="M40 10l14 14" stroke="${C.navy}" stroke-width="4"/>`);
  S.route = () => I(`<path d="M14 50c10-2 8-16 18-18s14 8 20-14" stroke="${C.orange}" stroke-width="3.5" stroke-dasharray="4 5" stroke-linecap="round" fill="none"/><path d="M14 36c-6 0-9 5-9 9 0 6 9 13 9 13s9-7 9-13c0-4-3-9-9-9z" fill="${C.coral}"/><circle cx="14" cy="45" r="3.4" fill="#fff"/><path d="M52 4c-6 0-9 5-9 9 0 6 9 13 9 13s9-7 9-13c0-4-3-9-9-9z" fill="${C.green}"/><circle cx="52" cy="13" r="3.4" fill="#fff"/>`);
  S.compass = () => I(`<circle cx="32" cy="32" r="27" fill="#fff" stroke="${C.navy}" stroke-width="4"/><path d="M32 10l6 22-6 22-6-22z" fill="${C.grey}"/><path d="M32 10l6 22H26z" fill="${C.red}"/><circle cx="32" cy="32" r="3.5" fill="${C.navy}"/>`);
  S.ramadan = () => I(`<path d="M38 6a26 26 0 100 52A34 34 0 0138 6z" fill="${C.gold}"/><path d="M44 14v10" stroke="${C.goldD}" stroke-width="2"/><path d="M38 24h12l-1.6 14H39.6z" fill="${C.orange}"/><path d="M41 28h6l-.8 6h-4.4z" fill="#fff3c4"/>`);
  S.abc = () => I(`<rect x="6" y="10" width="52" height="44" rx="8" fill="#fff" stroke="${C.coral}" stroke-width="3"/><text x="32" y="42" text-anchor="middle" font-family="Amiri, Nunito, serif" font-size="26" fill="${C.coral}">ا ب ت</text>`);
  S.mountain = () => I(`<path d="M2 56L24 18l10 14 8-10 20 34z" fill="${C.sandD}"/><path d="M24 18l6 8-6 4-4-4z" fill="#fff"/><circle cx="48" cy="14" r="7" fill="${C.gold}"/>`);
  S.water2 = () => I(`<path d="M14 26c4 8-6 14 0 22M26 22c4 8-6 14 0 22M38 26c4 8-6 14 0 22M50 22c4 8-6 14 0 22" stroke="${C.water}" stroke-width="4" stroke-linecap="round" fill="none"/>`);
  S.eye = () => I(`<path d="M4 32s10-16 28-16 28 16 28 16-10 16-28 16S4 32 4 32z" fill="#fff" stroke="${C.navy}" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="${C.teal}"/><circle cx="32" cy="32" r="4" fill="${C.navy}"/>`);

  /* ============ ABDEST STEP FIGURES (100×100) ============ */
  const drops = (pts) => pts.map(([x, y, s = 1]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-6C-2-2-4 0-4 2.5a4 4 0 008 0C4 0 2-2 0-6z" fill="${C.water}"/>`).join('');
  const bust = (inner = '') => `<path d="M18 100c0-22 14-34 32-34s32 12 32 34z" fill="${C.cloth}"/><rect x="43" y="56" width="14" height="14" rx="5" fill="${C.skin}"/><ellipse cx="50" cy="40" rx="19" ry="22" fill="${C.skin}"/><path d="M31 34c0-14 8-20 19-20s19 6 19 20c-4-6-11-8-19-8s-15 2-19 8z" fill="#fff"/>${inner}`;
  const hand = (x, y, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-9" y="-12" width="18" height="24" rx="8" fill="${C.skin}" stroke="${C.skinD}" stroke-width="1.6"/><rect x="-14" y="-6" width="8" height="14" rx="4" fill="${C.skin}" stroke="${C.skinD}" stroke-width="1.6" transform="rotate(-25 -10 0)"/></g>`;
  const AF = (body) => svg('0 0 100 100', body);

  S.a_niyyah = () => AF(`${bust()}<path d="M70 16a12 12 0 1112 12" fill="none" stroke="${C.gold}" stroke-width="0"/><circle cx="78" cy="18" r="13" fill="#fff" stroke="${C.gold}" stroke-width="2.5"/><circle cx="66" cy="34" r="3.5" fill="#fff" stroke="${C.gold}" stroke-width="2"/><path d="M78 26s-7-4-7-8.5c0-2 1.5-3.5 3.5-3.5 1.5 0 2.8.8 3.5 2 .7-1.2 2-2 3.5-2 2 0 3.5 1.5 3.5 3.5 0 4.5-7 8.5-7 8.5z" fill="${C.pink}"/>`);
  S.a_hands = () => AF(`<path d="M42 4h16v10H42z" fill="${C.grey}"/><path d="M50 14c-3 6-5 9-5 12a5 5 0 0010 0c0-3-2-6-5-12z" fill="${C.water}"/>${hand(38, 62, -30, 1.7)}${hand(62, 62, 30, 1.7)}<path d="M20 52c-2 4 0 8 3 10M80 52c2 4 0 8-3 10" stroke="${C.water}" stroke-width="3" stroke-linecap="round" fill="none"/>${drops([[30, 92], [50, 90, 1.2], [70, 92]])}`);
  S.a_mouth = () => AF(`${bust()}<rect x="44" y="45" width="12" height="5" rx="2.5" fill="${C.skinD}"/>${hand(66, 76, -40, 1.1)}<path d="M62 64c-3-6-7-10-10-13" stroke="${C.water}" stroke-width="3" stroke-linecap="round" fill="none"/>${drops([[60, 56, .8], [56, 60, .7]])}<text x="84" y="22" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="16" fill="${C.blue}">3×</text>`);
  S.a_nose = () => AF(`${bust()}<path d="M50 36c-1 4-3 7-4 9h8c-1-2-3-5-4-9z" fill="${C.skinD}"/>${hand(64, 70, -40, 1.1)}<path d="M60 60c-2-5-5-9-8-12" stroke="${C.water}" stroke-width="3" stroke-linecap="round" fill="none"/>${drops([[57, 52, .8]])}<text x="84" y="22" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="16" fill="${C.blue}">3×</text>`);
  S.a_face = () => AF(`${bust(`<ellipse cx="50" cy="42" rx="16" ry="18" fill="none" stroke="${C.water}" stroke-width="3" stroke-dasharray="5 4"/>`)}${hand(24, 50, 20, 1.15)}${hand(76, 50, -20, 1.15)}${drops([[30, 70], [70, 70], [50, 70, .9]])}<text x="80" y="18" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="16" fill="${C.blue}">3×</text>`);
  S.a_arms = () => AF(`<path d="M8 56h50" stroke="${C.cloth}" stroke-width="0"/><rect x="10" y="44" width="58" height="18" rx="9" fill="${C.skin}" stroke="${C.skinD}" stroke-width="1.6"/>${hand(74, 53, 90, 1.2)}<circle cx="16" cy="53" r="6" fill="${C.skinD}" opacity=".5"/><path d="M14 78h70" stroke="${C.blue}" stroke-width="3" stroke-linecap="round" marker-end="url(#ar)"/><path d="M78 72l8 6-8 6" stroke="${C.blue}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>${drops([[30, 36], [46, 34, 1.1], [62, 36]])}<text x="10" y="26" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="16" fill="${C.blue}">3×</text>`);
  S.a_head = () => AF(`${bust()}${hand(50, 14, 180, 1.35)}<path d="M28 22c8-10 36-10 44 0" stroke="${C.water}" stroke-width="3" stroke-dasharray="4 4" fill="none"/>`);
  S.a_ears = () => AF(`${bust(`<ellipse cx="31" cy="42" rx="4.5" ry="7" fill="${C.skinD}"/><ellipse cx="69" cy="42" rx="4.5" ry="7" fill="${C.skinD}"/>`)}${hand(20, 44, 10, 1)}${hand(80, 44, -10, 1)}`);
  S.a_neck = () => AF(`${bust()}${hand(34, 70, 70, 1)}${hand(66, 70, -70, 1)}<path d="M38 64h24" stroke="${C.water}" stroke-width="3" stroke-dasharray="4 3"/>`);
  S.a_feet = () => AF(`<path d="M18 30h18v34c0 6 4 10 12 12l18 4c6 1 8 10 0 10H22c-3 0-5-2-5-5z" fill="${C.skin}" stroke="${C.skinD}" stroke-width="1.6"/><circle cx="34" cy="68" r="5" fill="${C.skinD}" opacity=".5"/>${drops([[60, 50], [72, 58, 1.1], [52, 40, .9]])}<path d="M76 30c4 0 8 4 8 10" stroke="${C.water}" stroke-width="3" stroke-linecap="round" fill="none"/><text x="74" y="22" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="16" fill="${C.blue}">3×</text>`);
  S.a_dua = () => AF(`${bust()}${hand(34, 82, -10, 1.15)}${hand(66, 82, 10, 1.15)}<circle cx="80" cy="16" r="3" fill="${C.gold}"/><circle cx="88" cy="26" r="2" fill="${C.gold}"/><circle cx="20" cy="18" r="2.4" fill="${C.gold}"/>`);
  S.a_tayammum = () => AF(`<rect x="8" y="64" width="84" height="26" rx="6" fill="${C.sandD}"/><g fill="${C.brown}" opacity=".5"><circle cx="20" cy="74" r="2"/><circle cx="34" cy="80" r="1.6"/><circle cx="60" cy="72" r="2"/><circle cx="80" cy="82" r="1.8"/></g>${hand(36, 56, 180, 1.6)}${hand(64, 56, 180, 1.6)}<path d="M36 30v-14M64 30v-14" stroke="${C.blue}" stroke-width="3" stroke-linecap="round"/><path d="M30 22l6-7 6 7M58 22l6-7 6 7" stroke="${C.blue}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  S.a_shower = () => AF(`<path d="M30 8h40" stroke="${C.grey}" stroke-width="6" stroke-linecap="round"/><path d="M50 8v6" stroke="${C.grey}" stroke-width="5"/><path d="M34 14h32l-4 6H38z" fill="${C.navy}"/>${drops([[40, 30], [50, 34, 1.1], [60, 30], [44, 44], [56, 46], [36, 58, .9], [64, 58, .9], [50, 60]])}<path d="M28 96c0-14 10-22 22-22s22 8 22 22z" fill="${C.sky}" opacity=".6"/>`);

  /* ============ NAMAZ POSITIONS (100×120, side view facing right) ============ */
  const limb = (pts, w = 13, col = C.cloth) => `<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const head = (x, y, rot = 0) => `<g transform="rotate(${rot} ${x} ${y})"><circle cx="${x}" cy="${y}" r="12.5" fill="${C.skin}"/><path d="M${x - 12.5} ${y - 1.5}a12.5 12.5 0 0125 0z" fill="#fff" stroke="#e6e6ee" stroke-width="1"/></g>`;
  const handDot = (x, y) => `<circle cx="${x}" cy="${y}" r="6" fill="${C.skin}"/>`;
  const floor = `<rect x="2" y="113" width="96" height="6" rx="3" fill="${C.red}" opacity=".85"/>`;
  const feet = (x) => `<path d="M${x} 110h13" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/>`;
  const NF = (body) => svg('0 0 100 120', floor + body);
  const standing = (arm) => `${limb([[48, 74], [48, 108]], 19, C.clothD)}${feet(48)}${limb([[48, 42], [48, 76]], 30)}${head(48, 20)}${arm}`;
  const sitting = (arm, extra = '') => `${limb([[70, 108], [38, 108]], 17, C.clothD)}${limb([[68, 104], [40, 99]], 19, C.clothD)}${limb([[41, 96], [46, 62]], 30)}${head(48, 42)}${arm}${extra}`;

  S.n_qiyam = () => NF(standing(`${limb([[54, 46], [62, 60], [56, 68]], 11, C.clothD)}${handDot(55, 68)}`));
  S.n_takbir = () => NF(standing(`${limb([[54, 46], [66, 46], [63, 26]], 11, C.clothD)}${handDot(63, 23)}`));
  S.n_itidal = () => NF(standing(`${limb([[54, 46], [56, 62], [56, 76]], 11, C.clothD)}${handDot(56, 78)}`));
  S.n_ruku = () => NF(`${limb([[32, 72], [32, 108]], 19, C.clothD)}${feet(32)}${limb([[32, 68], [72, 66]], 30)}${head(88, 66, 90)}${limb([[68, 70], [52, 82], [36, 88]], 11, C.clothD)}${handDot(36, 88)}`);
  S.n_sajda = () => NF(`${limb([[12, 108], [36, 108]], 17, C.clothD)}${limb([[36, 106], [33, 82]], 19, C.clothD)}${limb([[34, 80], [64, 98]], 28)}${head(77, 104, 115)}${limb([[62, 96], [70, 106], [68, 109]], 10, C.clothD)}${handDot(69, 109)}`);
  S.n_jalsa = () => NF(sitting(`${limb([[48, 68], [58, 84], [66, 97]], 10, C.clothD)}${handDot(67, 98)}`));
  S.n_salam = () => NF(sitting(`${limb([[48, 68], [58, 84], [66, 97]], 10, C.clothD)}${handDot(67, 98)}`, `<path d="M66 22c7 4 9 11 7 18" stroke="${C.green}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M68 36l5 6 5-6" stroke="${C.green}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 22c-7 4-9 11-7 18" stroke="${C.green}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M18 36l5 6 5-6" stroke="${C.green}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`));
  S.n_dua = () => NF(sitting(`${limb([[48, 68], [62, 78], [70, 62]], 10, C.clothD)}${handDot(71, 59)}`, `<circle cx="82" cy="40" r="3" fill="${C.gold}"/><circle cx="88" cy="52" r="2" fill="${C.gold}"/>`));

  /* ============ LARGE ILLUSTRATIONS ============ */

  // Five pillars as a building
  S.pillars = (o) => {
    const L = [
      t(o, ['Schahada', 'Šehadet']), t(o, ['Gebet', 'Namaz']), t(o, ['Fasten', 'Post']),
      t(o, ['Zakat', 'Zekat']), t(o, ['Hadsch', 'Hadž']),
    ];
    const cols = [C.teal, C.green, C.gold, C.orange, C.violet];
    return svg('0 0 500 300', `
      <path d="M250 14L470 92H30z" fill="${C.teal}"/><path d="M250 34L420 86H80z" fill="#3cc2b9"/>
      <path d="M232 70a20 20 0 1028 -6 16 16 0 01-28 6z" fill="${C.gold}"/>
      <rect x="40" y="92" width="420" height="16" rx="4" fill="${C.navy}"/>
      ${L.map((l, i) => {
        const x = 62 + i * 80;
        return `<rect x="${x}" y="112" width="56" height="128" rx="8" fill="${cols[i]}"/><rect x="${x + 8}" y="112" width="8" height="128" fill="#fff" opacity=".25"/><circle cx="${x + 28}" cy="136" r="14" fill="#fff"/><text x="${x + 28}" y="142" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="17" fill="${cols[i]}">${i + 1}</text><text x="${x + 28}" y="${i % 2 ? 210 : 210}" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="${l.length > 7 ? 12.5 : 15}" fill="#fff" transform="rotate(0)">${l}</text>`;
      }).join('')}
      <rect x="30" y="240" width="440" height="18" rx="4" fill="${C.navy}"/>
      <rect x="14" y="258" width="472" height="26" rx="6" fill="${C.sandD}"/>
      <text x="250" y="277" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="16" fill="${C.navy}">${t(o, ['Iman – der Glaube ist das Fundament', 'Iman – vjerovanje je temelj'])}</text>`);
  };

  // Five prayer times along the sun's path
  S.prayertimes = (o) => {
    const P = [
      [70, 196, t(o, ['Fadschr', 'Sabah']), t(o, ['Morgendämmerung', 'zora'])],
      [250, 52, t(o, ['Dhuhr', 'Podne']), t(o, ['Mittag', 'podne'])],
      [380, 104, t(o, ['Asr', 'Ikindija']), t(o, ['Nachmittag', 'poslijepodne'])],
      [452, 196, t(o, ['Maghrib', 'Akšam']), t(o, ['Sonnenuntergang', 'zalazak sunca'])],
      [520, 120, t(o, ['Ischa', 'Jacija']), t(o, ['Nacht', 'noć'])],
    ];
    return svg('0 0 600 250', `
      <defs><linearGradient id="skyg" x1="0" x2="1"><stop offset="0" stop-color="#ffd9a8"/><stop offset=".25" stop-color="#cfeaff"/><stop offset=".7" stop-color="#cfeaff"/><stop offset=".82" stop-color="#ffb38a"/><stop offset="1" stop-color="#3a4b80"/></linearGradient></defs>
      <rect x="0" y="0" width="600" height="210" rx="18" fill="url(#skyg)"/>
      <path d="M40 200 Q250 -90 470 200" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="8 8"/>
      <g fill="#fff">${[[540, 40], [570, 70], [515, 80], [580, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5"/>`).join('')}</g>
      <path d="M548 92a16 16 0 100 30 20 20 0 010-30z" fill="${C.gold}" transform="translate(10 -60)"/>
      <rect x="0" y="196" width="600" height="54" rx="0" fill="${C.green}"/><rect x="0" y="236" width="600" height="14" fill="#27894d"/>
      ${P.map(([x, y, n, s], i) => `
        <circle cx="${x}" cy="${y}" r="${i === 1 ? 20 : 15}" fill="${i === 4 ? C.navy : C.gold}" stroke="#fff" stroke-width="4"/>
        <text x="${x}" y="${y + 5}" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="15" fill="#fff">${i + 1}</text>
        <text x="${x}" y="${i === 0 || i === 3 ? 225 : y + 38}" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="17" fill="${i === 0 || i === 3 ? '#fff' : C.navy}">${n}</text>
        <text x="${x}" y="${i === 0 || i === 3 ? 242 : y + 54}" text-anchor="middle" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="12" fill="${i === 0 || i === 3 ? '#e7ffe9' : C.ink}">${s}</text>`).join('')}`);
  };

  // Kaaba scene
  S.kaabaScene = () =>
    svg('0 0 400 260', `
      <rect x="0" y="0" width="400" height="260" rx="20" fill="#e8f6ff"/>
      <ellipse cx="200" cy="222" rx="190" ry="34" fill="#f6f1e7"/>
      ${[0, 1, 2].map((r) => `<ellipse cx="200" cy="222" rx="${80 + r * 40}" ry="${16 + r * 7}" fill="none" stroke="#e2d8c6" stroke-width="2"/>`).join('')}
      <path d="M120 80l80-30 80 30v120l-80 30-80-30z" fill="#1f1f2b"/>
      <path d="M120 80l80 30 80-30" fill="none" stroke="#353548" stroke-width="2"/>
      <path d="M200 110v120" stroke="#353548" stroke-width="2"/>
      <path d="M120 100l80 30 80-30v14l-80 30-80-30z" fill="${C.gold}"/>
      <path d="M226 150l26-10v52l-26 10z" fill="${C.goldD}"/>
      <circle cx="140" cy="185" r="6" fill="#6c6c7c" stroke="${C.gold}" stroke-width="2"/>
      ${Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; const x = 200 + Math.cos(a) * 165; const y = 222 + Math.sin(a) * 28; return `<circle cx="${x}" cy="${y - 10}" r="5" fill="#fff" stroke="#bbb"/><rect x="${x - 4}" y="${y - 5}" width="8" height="12" rx="3" fill="#fff" stroke="#bbb"/>`; }).join('')}`);

  // Hajj route
  S.hajjmap = (o) => {
    const N = {
      mekka: t(o, ['Mekka', 'Mekka']), mina: 'Mina', muz: t(o, ['Muzdalifa', 'Muzdelifa']), arafat: t(o, ['Arafat', 'Arefat']),
    };
    return svg('0 0 600 260', `
      <rect x="0" y="0" width="600" height="260" rx="20" fill="#fbf3e2"/>
      <path d="M0 210 Q150 170 300 200 T600 190 V260 H0z" fill="#f1e2c0"/>
      <path d="M80 150 C150 110 190 110 240 130 S350 160 400 120 S500 70 530 100" fill="none" stroke="${C.orange}" stroke-width="5" stroke-dasharray="10 9" stroke-linecap="round"/>
      <path d="M530 100 C470 170 350 190 260 160" fill="none" stroke="${C.teal}" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round"/>
      <g transform="translate(50 105)"><path d="M0 22l30-11 30 11v40l-30 11-30-11z" fill="#1f1f2b"/><path d="M0 30l30 11 30-11v6l-30 11-30-11z" fill="${C.gold}"/></g>
      <g transform="translate(205 92)">${[0, 1, 2, 3].map((i) => `<path d="M${i * 18} 40l11-20 11 20z" fill="#fff" stroke="${C.grey}" stroke-width="1.5"/>`).join('')}</g>
      <g transform="translate(375 108)">${[[0, 12], [10, 8], [20, 14], [6, 18], [16, 20]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#a7a19a"/>`).join('')}</g>
      <g transform="translate(490 46)"><path d="M0 60L38 6l38 54z" fill="${C.sandD}"/><rect x="34" y="0" width="7" height="22" rx="2" fill="#fff"/></g>
      ${[[80, 205, N.mekka, '①⑥'], [245, 165, N.mina, '②⑤'], [405, 168, N.muz, '④'], [528, 140, N.arafat, '③']]
        .map(([x, y, n, d]) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="19" fill="${C.navy}">${n}</text><text x="${x}" y="${y + 22}" text-anchor="middle" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="800" font-size="15" fill="${C.orange}">${d}</text>`).join('')}`);
  };

  // Mosque cross-section with numbered parts
  S.mosqueParts = () => {
    const n = (x, y, k) => `<circle cx="${x}" cy="${y}" r="13" fill="${C.coral}" stroke="#fff" stroke-width="3"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="15" fill="#fff">${k}</text>`;
    return svg('0 0 520 330', `
      <rect x="0" y="0" width="520" height="330" rx="20" fill="#eaf6ff"/>
      <rect x="0" y="290" width="520" height="40" fill="${C.sand}"/>
      <rect x="430" y="40" width="34" height="250" rx="4" fill="${C.teal}"/><rect x="424" y="110" width="46" height="10" rx="3" fill="#178c86"/><path d="M430 40l17-34 17 34z" fill="${C.green}"/><circle cx="447" cy="4" r="4" fill="${C.gold}"/>
      <path d="M90 160c0-70 50-110 130-110s130 40 130 110z" fill="${C.green}"/><path d="M220 50V26" stroke="${C.gold}" stroke-width="4"/><path d="M226 14a9 9 0 100 16 10 10 0 010-16z" fill="${C.gold}"/>
      <rect x="70" y="160" width="300" height="130" fill="#fff" stroke="${C.grey}" stroke-width="3"/>
      <path d="M78 290V215c0-16 10-28 22-28s22 12 22 28v75z" fill="#d7ecff" stroke="${C.blue}" stroke-width="3"/>
      <path d="M130 290v-80h18l40 80z" fill="${C.brown}"/><path d="M130 210h18v-12h-18z" fill="${C.goldD}"/>${[0, 1, 2, 3].map((i) => `<path d="M${150 + i * 9} ${226 + i * 16}h12" stroke="#fff" stroke-width="2"/>`).join('')}
      <rect x="290" y="210" width="80" height="8" fill="${C.brown}"/><rect x="296" y="218" width="6" height="72" fill="${C.brown}"/><rect x="358" y="218" width="6" height="72" fill="${C.brown}"/>
      <rect x="200" y="258" width="40" height="32" rx="3" fill="${C.goldD}"/><rect x="196" y="252" width="48" height="8" rx="3" fill="${C.brown}"/>
      <rect x="70" y="284" width="300" height="6" fill="${C.red}"/>
      <ellipse cx="410" cy="300" rx="42" ry="10" fill="#b7dcf7"/><rect x="390" y="270" width="40" height="30" fill="#fff" stroke="${C.grey}" stroke-width="2"/><path d="M386 270l24-22 24 22z" fill="${C.teal}"/>${drops([[400, 290, .8], [420, 290, .8]])}
      ${n(100, 176, 1)}${n(150, 186, 2)}${n(220, 236, 3)}${n(330, 196, 4)}${n(220, 100, 5)}${n(447, 80, 6)}${n(470, 270, 7)}${n(250, 306, 8)}`);
  };

  // Hijri months wheel
  S.monthsWheel = () => {
    const seg = (i) => {
      const a0 = ((i - 3) / 12) * Math.PI * 2, a1 = ((i - 2) / 12) * Math.PI * 2;
      const p = (a, r) => `${150 + Math.cos(a) * r} ${150 + Math.sin(a) * r}`;
      const sacred = [0, 6, 10, 11].includes(i), ram = i === 8;
      const col = ram ? C.gold : sacred ? C.violet : i % 2 ? '#9ad7f5' : '#bfe6fa';
      const am = (a0 + a1) / 2;
      return `<path d="M${p(a0, 60)} L${p(a0, 140)} A140 140 0 0 1 ${p(a1, 140)} L${p(a1, 60)} A60 60 0 0 0 ${p(a0, 60)}z" fill="${col}" stroke="#fff" stroke-width="3"/><text x="${150 + Math.cos(am) * 102}" y="${150 + Math.sin(am) * 102 + 7}" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="21" fill="${sacred || ram ? '#fff' : C.navy}">${i + 1}</text>`;
    };
    return svg('0 0 300 300', `${Array.from({ length: 12 }, (_, i) => seg(i)).join('')}<circle cx="150" cy="150" r="56" fill="#fff"/><path d="M160 118a32 32 0 100 64 42 42 0 010-64z" fill="${C.gold}"/>`);
  };

  // Hijra map Mekka -> Medina
  S.hijramap = (o) =>
    svg('0 0 400 220', `
      <rect x="0" y="0" width="400" height="220" rx="18" fill="#fbf3e2"/>
      <path d="M0 170 Q100 140 200 165 T400 150 V220 H0z" fill="#f1e2c0"/>
      <path d="M320 60 C260 40 200 120 150 110 S90 160 80 170" fill="none" stroke="${C.orange}" stroke-width="4" stroke-dasharray="8 8" stroke-linecap="round"/>
      <g transform="translate(300 18)"><path d="M20 0C9 0 2 8 2 16c0 12 18 28 18 28s18-16 18-28C38 8 31 0 20 0z" fill="${C.green}"/><circle cx="20" cy="16" r="6" fill="#fff"/></g>
      <g transform="translate(60 128)"><path d="M20 0C9 0 2 8 2 16c0 12 18 28 18 28s18-16 18-28C38 8 31 0 20 0z" fill="${C.coral}"/><circle cx="20" cy="16" r="6" fill="#fff"/></g>
      <text x="320" y="88" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="18" fill="${C.navy}">${t(o, ['Medina', 'Medina'])}</text>
      <text x="80" y="200" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="18" fill="${C.navy}">${t(o, ['Mekka', 'Mekka'])}</text>
      <text x="215" y="80" text-anchor="middle" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="800" font-size="14" fill="${C.orange}">≈ 400 km · 622</text>
      <g transform="translate(176 118)"><ellipse cx="18" cy="14" rx="16" ry="8" fill="${C.brown}"/><path d="M30 10l8-16h6" stroke="${C.brown}" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M6 18v14M14 20v12M24 20v12M30 18v14" stroke="${C.brown}" stroke-width="3.5" stroke-linecap="round"/><path d="M10 4c4-6 12-6 16 0z" fill="${C.red}"/></g>`);

  // Iman-Islam-Ihsan tree
  S.tree3 = (o) =>
    svg('0 0 420 300', `
      <rect x="0" y="0" width="420" height="300" rx="20" fill="#f3fbf5"/>
      <path d="M150 300c20-30 40-40 60-40s40 10 60 40z" fill="${C.brown}" opacity=".35"/>
      <path d="M195 270h30V170h-30z" fill="${C.brown}"/>
      ${[[210, 110, 90, C.green], [140, 150, 55, '#3cb36c'], [280, 150, 55, '#3cb36c']].map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('')}
      ${[[160, 90], [250, 80], [205, 60], [130, 160], [290, 160], [230, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${C.coral}"/>`).join('')}
      <path d="M180 270c-20 10-40 14-60 14M240 270c20 10 40 14 60 14M210 270v24" stroke="${C.brown}" stroke-width="6" stroke-linecap="round"/>
      <rect x="140" y="12" width="140" height="30" rx="15" fill="#fff" stroke="${C.coral}" stroke-width="3"/><text x="210" y="33" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="16" fill="${C.coral}">${t(o, ['Ihsan – Früchte', 'Ihsan – plodovi'])}</text>
      <rect x="230" y="196" width="150" height="30" rx="15" fill="#fff" stroke="${C.teal}" stroke-width="3"/><text x="305" y="217" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="16" fill="${C.teal}">${t(o, ['Islam – Stamm', 'Islam – stablo'])}</text>
      <rect x="40" y="250" width="150" height="30" rx="15" fill="#fff" stroke="${C.violet}" stroke-width="3"/><text x="115" y="271" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="600" font-size="16" fill="${C.violet}">${t(o, ['Iman – Wurzeln', 'Iman – korijen'])}</text>`);

  // Qibla compass scene
  S.qibla = (o) =>
    svg('0 0 300 220', `
      <rect x="0" y="0" width="300" height="220" rx="18" fill="#eef7ff"/>
      <circle cx="110" cy="115" r="80" fill="#fff" stroke="${C.navy}" stroke-width="5"/>
      ${['N', 'E', 'S', 'W'].map((d, i) => `<text x="${110 + Math.sin((i * Math.PI) / 2) * 62}" y="${121 - Math.cos((i * Math.PI) / 2) * 62}" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="16" fill="${C.ink}">${t(o, [['N', 'O', 'S', 'W'][i], ['S', 'I', 'J', 'Z'][i]])}</text>`).join('')}
      <g transform="rotate(136 110 115)"><path d="M110 50l10 65-10 65-10-65z" fill="${C.grey}"/><path d="M110 50l10 65h-20z" fill="${C.green}"/></g>
      <circle cx="110" cy="115" r="6" fill="${C.navy}"/>
      <g transform="translate(220 150)"><path d="M0 14l26-10 26 10v34l-26 10-26-10z" fill="#1f1f2b"/><path d="M0 22l26 10 26-10v6l-26 10-26-10z" fill="${C.gold}"/></g>
      <path d="M160 160 Q190 175 212 170" stroke="${C.green}" stroke-width="3" stroke-dasharray="5 5" fill="none"/>`);

  // Tasbih counting 33/33/34
  S.tasbihCount = (o) => {
    const row = (y, n, col, label, lat) => `<g>${Array.from({ length: 11 }, (_, i) => `<circle cx="${30 + i * 20}" cy="${y}" r="7.5" fill="${col}"/>`).join('')}<text x="262" y="${y - 2}" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="17" fill="${C.navy}">${n}×</text><text x="262" y="${y + 15}" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="800" font-size="12" fill="${C.ink}">${lat}</text></g>`;
    return svg('0 0 400 150', `<rect x="0" y="0" width="400" height="150" rx="16" fill="#f1fbfa"/>
      ${row(32, 33, C.teal, '', 'Subhanallah')}${row(75, 33, C.green, '', t(o, ['Al-hamdu lillah', 'Elhamdulillah']))}${row(118, 33, C.gold, '', t(o, ['Allahu akbar', 'Allahu ekber']))}`);
  };

  // Moon phases / hilal
  S.hilal = (o) =>
    svg('0 0 500 140', `<rect x="0" y="0" width="500" height="140" rx="16" fill="#27365f"/>
      ${[...Array(5)].map((_, i) => { const x = 60 + i * 95; const k = [0.15, 0.4, 1, 0.4, 0.15][i]; return `<circle cx="${x}" cy="62" r="30" fill="#3d4d7c"/>${i === 2 ? `<circle cx="${x}" cy="62" r="30" fill="${C.gold}"/>` : `<path d="M${x} 32a30 30 0 010 60 ${30 * (1 - k * 2)} 30 0 0${i < 2 ? 1 : 0} 0 -60z" fill="${C.gold}" transform="${i > 2 ? `scale(-1 1) translate(${-2 * x} 0)` : ''}"/>`}`; }).join('')}
      ${[t(o, ['Hilal: Neumond-Sichel', 'Hilal: mladi mjesec']), '', t(o, ['Vollmond (14.–15.)', 'Pun mjesec (14.–15.)']), '', t(o, ['Monatsende', 'Kraj mjeseca'])].map((l, i) => (l ? `<text x="${60 + i * 95}" y="118" text-anchor="middle" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="800" font-size="12" fill="#fff">${l}</text>` : '')).join('')}`);

  // Zakat 2.5% visual
  S.zakat = (o) =>
    svg('0 0 400 180', `<rect x="0" y="0" width="400" height="180" rx="16" fill="#fff8e6"/>
      ${Array.from({ length: 40 }, (_, i) => `<circle cx="${30 + (i % 20) * 13}" cy="${55 + Math.floor(i / 20) * 30}" r="10" fill="${i === 39 ? C.green : C.gold}" stroke="${i === 39 ? '#1f7a43' : C.goldD}" stroke-width="2"/>`).join('')}
      <text x="300" y="70" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="36" fill="${C.green}">2,5 %</text>
      <text x="300" y="96" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="800" font-size="13" fill="${C.ink}">= 1 / 40</text>
      <text x="200" y="140" text-anchor="middle" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="14" fill="${C.ink}">${t(o, ['Von 40 Münzen gibst du 1 Münze als Zakat.', 'Od 40 kovanica daješ 1 kovanicu kao zekat.'])}</text>`);

  // Quran in numbers
  S.quranStats = (o) => {
    const items = [
      ['114', t(o, ['Suren', 'sura'])], ['6236', t(o, ['Verse', 'ajeta'])], ['30', t(o, ['Dschuz’ (Teile)', 'džuzova'])], ['23', t(o, ['Jahre Offenbarung', 'godine objave'])],
    ];
    return svg('0 0 520 120', items.map(([n, l], i) => `<g transform="translate(${i * 130} 0)"><rect x="4" y="6" width="120" height="108" rx="18" fill="${['#e8f7ef', '#e9f5ff', '#fff4dd', '#f3edff'][i]}"/><text x="64" y="62" text-anchor="middle" font-family="'Baloo 2', Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="700" font-size="36" fill="${[C.green, C.blue, C.goldD, C.violet][i]}">${n}</text><text x="64" y="90" text-anchor="middle" font-family="Nunito, 'Ilmihal Symbols', Amiri, sans-serif" font-weight="800" font-size="14" fill="${C.ink}">${l}</text></g>`).join(''));
  };

  // Decorative 8-point star tile for backgrounds
  // Islamic geometric pattern: the classic 8-pointed "star and cross" (khatam) interlace.
  // Built with the Hankin method on a 4.8.8 (octagon + square) tiling, like traditional girih work.
  const khatamTile = (() => {
    const a = 20, p = a * (1 + Math.SQRT2), theta = (67.5 * Math.PI) / 180;
    const poly = (cx, cy, n, R, rot) => Array.from({ length: n }, (_, k) => [cx + R * Math.cos(rot + (2 * Math.PI * k) / n), cy + R * Math.sin(rot + (2 * Math.PI * k) / n)]);
    const hit = (p1, d1, p2, d2) => {
      const den = d1[0] * d2[1] - d1[1] * d2[0];
      const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / den;
      return [p1[0] + d1[0] * t, p1[1] + d1[1] * t];
    };
    const hankin = (v) => {
      const n = v.length, segs = [];
      const mid = (i) => { const A = v[i], B = v[(i + 1) % n]; return [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; };
      const dir = (i, toward) => {
        const A = v[i], B = v[(i + 1) % n], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const e = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], nrm = [-e[1], e[0]]; // inward for counter-clockwise order
        const s = toward ? 1 : -1;
        return [s * e[0] * Math.cos(theta) + nrm[0] * Math.sin(theta), s * e[1] * Math.cos(theta) + nrm[1] * Math.sin(theta)];
      };
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, M1 = mid(i), M2 = mid(j);
        const X = hit(M1, dir(i, true), M2, dir(j, false));
        segs.push(`M${M1[0].toFixed(2)} ${M1[1].toFixed(2)}L${X[0].toFixed(2)} ${X[1].toFixed(2)}L${M2[0].toFixed(2)} ${M2[1].toFixed(2)}`);
      }
      return segs.join('');
    };
    const Ro = a / (2 * Math.sin(Math.PI / 8)), Rs = a / Math.SQRT2;
    let d = hankin(poly(p / 2, p / 2, 8, Ro, Math.PI / 8));
    for (const [x, y] of [[0, 0], [p, 0], [0, p], [p, p]]) d += hankin(poly(x, y, 4, Rs, 0));
    return { p, d };
  })();
  let patId = 0;
  S.pattern = (o = {}) => {
    const col = o.color || '#fff', op = o.opacity || 0.35, sc = o.scale || 1, id = `khatam${patId++}`;
    const { p, d } = khatamTile;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" preserveAspectRatio="none"><defs><pattern id="${id}" width="${p * sc}" height="${p * sc}" patternUnits="userSpaceOnUse"><path d="${d}" transform="scale(${sc})" fill="none" stroke="${col}" stroke-width="${1.6 / sc}" stroke-linejoin="round" opacity="${op}"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;
  };

  /** Mixes a #rrggbb colour with white (k = 0 … 1). */
  const tint = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + 255 * k).toString(16).padStart(2, '0')).join('');

  // Cover illustration
  // o.color: a mosque's own cover colour – the sky then fades from that colour to a lighter tint of it
  S.cover = (o = {}) =>
    svg('0 0 800 620', `
      <defs>
        ${/^#[0-9a-fA-F]{6}$/.test(o.color || '')
          ? `<linearGradient id="cv-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.color}"/><stop offset=".6" stop-color="${tint(o.color, 0.18)}"/><stop offset="1" stop-color="${tint(o.color, 0.45)}"/></linearGradient>`
          : '<linearGradient id="cv-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2a55"/><stop offset=".6" stop-color="#3b4f8f"/><stop offset="1" stop-color="#7e8fd0"/></linearGradient>'}
        <linearGradient id="cv-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3cb36c"/><stop offset="1" stop-color="#23824a"/></linearGradient>
      </defs>
      <rect width="800" height="620" fill="url(#cv-sky)"/>
      ${[[80, 70, 3], [160, 140, 2], [250, 50, 2.5], [330, 120, 1.8], [470, 60, 2.2], [690, 150, 2.6], [740, 60, 2], [620, 230, 1.6], [120, 250, 1.6], [40, 180, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`).join('')}
      ${[[400, 40], [700, 110], [200, 200]].map(([x, y]) => `<path transform="translate(${x} ${y}) scale(.8)" d="M0-14l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="${C.gold}"/>`).join('')}
      <path d="M620 80a70 70 0 100 140 91 91 0 010-140z" fill="${C.gold}"/>
      <path d="M0 470 Q200 400 400 450 T800 430 V620 H0z" fill="url(#cv-hill)"/>
      <g transform="translate(250 230)">
        <rect x="-60" y="10" width="30" height="230" rx="8" fill="#fff"/><path d="M-60 10l15-40 15 40z" fill="${C.gold}"/><rect x="-66" y="70" width="42" height="10" rx="4" fill="#e7e1f5"/>
        <rect x="270" y="10" width="30" height="230" rx="8" fill="#fff"/><path d="M270 10l15-40 15 40z" fill="${C.gold}"/><rect x="264" y="70" width="42" height="10" rx="4" fill="#e7e1f5"/>
        <path d="M30 140c0-80 45-120 90-140 45 20 90 60 90 140z" fill="#fff"/><path d="M120 0v-26" stroke="${C.gold}" stroke-width="6"/><path d="M128 -46a12 12 0 100 22 14 14 0 010-22z" fill="${C.gold}"/>
        <path d="M-20 160c0-34 18-50 40-56 22 6 40 22 40 56zM180 160c0-34 18-50 40-56 22 6 40 22 40 56z" fill="#f2eefc"/>
        <rect x="-30" y="150" width="300" height="100" fill="#fff"/>
        ${[0, 1, 2, 3, 4].map((i) => `<path d="M${-6 + i * 58} 250v-48a14 14 0 0128 0v48z" fill="${i === 2 ? C.gold : '#c9d3f5'}"/>`).join('')}
      </g>
      <g transform="translate(400 540)">
        <path d="M-150 30 L0 -10 L150 30 L0 70z" fill="${C.brown}"/><path d="M-150 30 L0 70 L0 80 L-150 40z" fill="#7d5233"/><path d="M150 30 L0 70 L0 80 L150 40z" fill="#6b4529"/>
        <path d="M-130 10c50-28 100-28 130 -6v-0c30-22 80-22 130 6l-10 18c-45-20-90-20-120 4-30-24-75-24-120-4z" fill="#fff"/>
        <path d="M-110 6c40-14 70-12 100 0M10 6c30-12 60-14 100 0" stroke="#d9d3c6" stroke-width="3" fill="none"/>
      </g>`);

  // Notes page decoration (lines handled by CSS) — small mosque silhouette
  S.footerMosque = () => svg('0 0 200 40', `<path d="M0 40h200" stroke="currentColor" stroke-width="2"/><path d="M70 40V26c0-8 13-16 30-18 17 2 30 10 30 18v14z" fill="currentColor" opacity=".25"/><rect x="50" y="10" width="6" height="30" fill="currentColor" opacity=".25"/><rect x="144" y="10" width="6" height="30" fill="currentColor" opacity=".25"/>`);
})();
