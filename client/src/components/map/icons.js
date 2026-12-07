import L from 'leaflet';

// Marker icons drawn with CSS (no image assets): shape + letter, so they differ without colour.
const pin = (bg, letter, shape = '50% 50% 50% 0') =>
  L.divIcon({
    className: '',
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -28],
    html: `<div style="width:30px;height:30px;border-radius:${shape};transform:rotate(-45deg);background:${bg};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center"><span style="transform:rotate(45deg);color:#fff;font:700 13px/1 system-ui">${letter}</span></div>`,
  });

export const ICONS = {
  food: pin('rgb(21,128,61)', 'F'),
  pickup: pin('rgb(21,128,61)', 'P'),
  drop: pin('rgb(17,24,39)', 'D', '4px'),
  ngo: pin('rgb(29,78,216)', 'N', '4px'),
  me: pin('rgb(185,28,28)', '★', '50%'),
  approx: L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: '<div style="width:22px;height:22px;border-radius:50%;background:rgba(21,128,61,.35);border:2px dashed rgb(21,128,61)"></div>',
  }),
};
