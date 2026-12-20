/* Собствен комплект икони (24x24, линейни). Използват се в цветен кръг. */
(function () {
  const P = (d) => `<path d="${d}"/>`;
  const C = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}"${fill ? ' fill="currentColor"' : ''}/>`;
  const R = (x, y, w, h, rx) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx || 0}"/>`;
  window.ICONS = {
    cart: P('M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.4a1 1 0 0 0 1-.8L19.5 8H6') + C(9, 19, 1.3, 1) + C(17, 19, 1.3, 1),
    food: P('M5 3v5a3 3 0 0 0 6 0V3M8 3v18') + P('M17 21V3c-2 1-3.5 4-3.5 8H17'),
    beer: R(6, 7, 9, 13, 2) + P('M15 10h2.5a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-1.5 1.5H15M6 7c0-1.8 1.6-3 3.2-2.4C10 3.6 12.2 3.6 12.7 5c1.4-.3 2.3.7 2.3 2'),
    bank: P('M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18'),
    back: P('M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-4'),
    box: P('M3 7.5L12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9'),
    plug: P('M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5'),
    home: P('M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10'),
    coffee: P('M5 9h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.5 2.5 0 0 1 0 5h-2M9 3v3M12 3v3'),
    makeup: R(8, 14, 8, 7, 1) + P('M9 14V9.5l3-4.5 3 4.5V14'),
    pills: P('M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7zM8 8l7 7'),
    work: R(3, 7, 18, 13, 2) + P('M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18'),
    shirt: P('M8 3L3 7l3 3 2-1.5V21h8V8.5L18 10l3-3-5-4a4 4 0 0 1-8 0z'),
    spray: P('M8 10h7v11H8zM10 10V6h4v4M10 6h5M17 5l3-1M17 8h3M17 11l3 1'),
    movie: R(3, 9, 18, 11, 2) + P('M3 9l2-5h16l-2 5M10 12.5v4.5l4-2.25z'),
    phone: R(7, 2.5, 10, 19, 2) + P('M11 18.5h2'),
    drop: P('M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z'),
    bulb: P('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z'),
    piggy: P('M4 12c0-3 3-5.5 7.5-5.5S19 8 19 11v1.5l2 .5v3h-2.5l-1 1.5V19h-3v-1.5H10V19H7v-2.5C5 15.5 4 14 4 12z') + C(15, 11, .9, 1) + P('M3 9.5l1.5 1'),
    tv: R(3, 6, 18, 12, 2) + P('M8 21h8M9 3l3 3 3-3'),
    smoke: R(3, 15, 14, 4, 0) + R(17, 15, 4, 4, 0) + P('M18 12c0-2 2-2 2-4s-2-2-2-4'),
    cross: P('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
    ticket: P('M3 9a2 2 0 0 1 0 6v3h18v-3a2 2 0 0 1 0-6V6H3zM14 6v12'),
    cash: R(2, 6, 20, 12, 2) + C(12, 12, 3),
    euro: C(12, 12, 9) + P('M15 9.2a4 4 0 1 0 0 5.6M8 11h6M8 13h6'),
    card: R(2, 5, 20, 14, 2) + P('M2 10h20M6 15h4'),
    wallet: P('M3 7a2 2 0 0 1 2-2h13v3M3 7v11a2 2 0 0 0 2 2h15V8H5a2 2 0 0 1-2-1zM16 14h2'),
    transfer: P('M4 8h14l-3-3M20 16H6l3 3'),
    star: P('M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.3l1-6.2L3 9.7l6.2-.9z'),
  };
  window.iconSVG = (name, color, size) =>
    `<span class="ic" style="background:${color};width:${size || 38}px;height:${size || 38}px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="color:#fff;width:60%;height:60%">${window.ICONS[name] || window.ICONS.star}</svg></span>`;
})();
