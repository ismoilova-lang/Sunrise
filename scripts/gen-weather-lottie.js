const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'src', 'animations');
fs.mkdirSync(dir, {recursive: true});

const CENTER = [120, 120, 0];

function fill(rgba) {
  return {ty: 'fl', c: {a: 0, k: rgba}, o: {a: 0, k: 100}, r: 1, nm: 'fill'};
}

function ellipse(w, h) {
  return {ty: 'el', d: 1, p: {a: 0, k: [0, 0]}, s: {a: 0, k: [w, h]}, nm: 'ellipse'};
}

function rect(w, h, r, x, y) {
  return {
    ty: 'rc',
    d: 1,
    p: {a: 0, k: [x, y]},
    s: {a: 0, k: [w, h]},
    r: {a: 0, k: r},
    nm: 'rect',
  };
}

function groupTransform(x, y, rotation = 0) {
  return {
    ty: 'tr',
    p: {a: 0, k: [x, y]},
    a: {a: 0, k: [0, 0]},
    s: {a: 0, k: [100, 100]},
    r: {a: 0, k: rotation},
    o: {a: 0, k: 100},
    sk: {a: 0, k: 0},
    sa: {a: 0, k: 0},
    nm: 'transform',
  };
}

function blob(w, h, x, y, color) {
  return {
    ty: 'gr',
    nm: 'blob',
    it: [ellipse(w, h), fill(color), groupTransform(x, y)],
  };
}

function scalarKeys(keys) {
  return {
    a: 1,
    k: keys.map((key, index) => {
      if (index === keys.length - 1) {
        return {t: key.t, s: [key.s]};
      }
      return {
        t: key.t,
        s: [key.s],
        i: {x: [0.5], y: [1]},
        o: {x: [0.5], y: [0]},
      };
    }),
  };
}

function vectorKeys(keys) {
  return {
    a: 1,
    k: keys.map((key, index) => {
      if (index === keys.length - 1) {
        return {t: key.t, s: key.s};
      }
      return {
        t: key.t,
        s: key.s,
        i: {x: [0.5, 0.5, 0.5], y: [1, 1, 1]},
        o: {x: [0.5, 0.5, 0.5], y: [0, 0, 0]},
      };
    }),
  };
}

function layer({name, ind, shapes, position, rotation, scale, opacity, start = 0, end = 120}) {
  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: name,
    sr: 1,
    ks: {
      o: opacity ?? {a: 0, k: 100},
      r: rotation ?? {a: 0, k: 0},
      p: position ?? {a: 0, k: CENTER},
      a: {a: 0, k: [0, 0, 0]},
      s: scale ?? {a: 0, k: [100, 100, 100]},
    },
    ao: 0,
    shapes,
    ip: 0,
    op: end,
    st: start,
    bm: 0,
  };
}

function cloudShapes(color) {
  return [
    blob(128, 74, 8, 16, color),
    blob(78, 78, -42, 8, color),
    blob(92, 70, 48, 4, color),
  ];
}

function sunShapes() {
  const rays = [];
  for (let index = 0; index < 8; index += 1) {
    rays.push({
      ty: 'gr',
      nm: `ray${index}`,
      it: [rect(12, 28, 6, 0, -78), fill([1, 0.78, 0.22, 1]), groupTransform(0, 0, index * 45)],
    });
  }
  return rays;
}

function fallingDot(color, radius) {
  return [ellipse(radius, radius), fill(color)];
}

const sun = {
  v: '5.8.1',
  fr: 30,
  ip: 0,
  op: 120,
  w: 240,
  h: 240,
  nm: 'sun',
  ddd: 0,
  assets: [],
  layers: [
    layer({
      name: 'glow',
      ind: 3,
      shapes: [ellipse(190, 190), fill([1, 0.86, 0.35, 1])],
      opacity: scalarKeys([
        {t: 0, s: 25},
        {t: 60, s: 45},
        {t: 120, s: 25},
      ]),
      scale: vectorKeys([
        {t: 0, s: [90, 90, 100]},
        {t: 60, s: [108, 108, 100]},
        {t: 120, s: [90, 90, 100]},
      ]),
    }),
    layer({
      name: 'rays',
      ind: 2,
      shapes: sunShapes(),
      rotation: scalarKeys([
        {t: 0, s: 0},
        {t: 120, s: 360},
      ]),
    }),
    layer({
      name: 'disc',
      ind: 1,
      shapes: [ellipse(112, 112), fill([1, 0.84, 0.28, 1])],
      scale: vectorKeys([
        {t: 0, s: [96, 96, 100]},
        {t: 60, s: [104, 104, 100]},
        {t: 120, s: [96, 96, 100]},
      ]),
    }),
  ],
};

const moon = {
  v: '5.8.1',
  fr: 30,
  ip: 0,
  op: 120,
  w: 240,
  h: 240,
  nm: 'moon',
  ddd: 0,
  assets: [],
  layers: [
    layer({
      name: 'star-a',
      ind: 4,
      shapes: [ellipse(10, 10), fill([1, 1, 1, 1])],
      position: {a: 0, k: [52, 58, 0]},
      opacity: scalarKeys([
        {t: 0, s: 30},
        {t: 40, s: 100},
        {t: 80, s: 30},
        {t: 120, s: 30},
      ]),
    }),
    layer({
      name: 'star-b',
      ind: 3,
      shapes: [ellipse(7, 7), fill([1, 1, 1, 1])],
      position: {a: 0, k: [188, 78, 0]},
      opacity: scalarKeys([
        {t: 0, s: 100},
        {t: 50, s: 20},
        {t: 120, s: 100},
      ]),
    }),
    layer({
      name: 'star-c',
      ind: 2,
      shapes: [ellipse(8, 8), fill([1, 1, 1, 1])],
      position: {a: 0, k: [170, 168, 0]},
      opacity: scalarKeys([
        {t: 0, s: 40},
        {t: 70, s: 100},
        {t: 120, s: 40},
      ]),
    }),
    layer({
      name: 'moon',
      ind: 1,
      shapes: [
        blob(118, 118, 0, 0, [0.95, 0.96, 1, 1]),
        blob(22, 22, 22, -12, [0.8, 0.85, 0.95, 1]),
        blob(12, 12, -18, 20, [0.8, 0.85, 0.95, 1]),
      ],
      position: vectorKeys([
        {t: 0, s: [120, 126, 0]},
        {t: 60, s: [120, 112, 0]},
        {t: 120, s: [120, 126, 0]},
      ]),
    }),
  ],
};

const cloud = {
  v: '5.8.1',
  fr: 30,
  ip: 0,
  op: 120,
  w: 240,
  h: 240,
  nm: 'cloud',
  ddd: 0,
  assets: [],
  layers: [
    layer({
      name: 'cloud',
      ind: 1,
      shapes: cloudShapes([0.93, 0.96, 1, 1]),
      position: vectorKeys([
        {t: 0, s: [112, 124, 0]},
        {t: 60, s: [132, 116, 0]},
        {t: 120, s: [112, 124, 0]},
      ]),
    }),
  ],
};

const partly = {
  v: '5.8.1',
  fr: 30,
  ip: 0,
  op: 120,
  w: 240,
  h: 240,
  nm: 'partly',
  ddd: 0,
  assets: [],
  layers: [
    layer({
      name: 'rays',
      ind: 3,
      shapes: sunShapes(),
      position: {a: 0, k: [92, 96, 0]},
      scale: {a: 0, k: [62, 62, 100]},
      rotation: scalarKeys([
        {t: 0, s: 0},
        {t: 120, s: 360},
      ]),
    }),
    layer({
      name: 'disc',
      ind: 2,
      shapes: [ellipse(112, 112), fill([1, 0.84, 0.28, 1])],
      position: {a: 0, k: [92, 96, 0]},
      scale: {a: 0, k: [62, 62, 100]},
    }),
    layer({
      name: 'cloud',
      ind: 1,
      shapes: cloudShapes([0.95, 0.97, 1, 1]),
      position: vectorKeys([
        {t: 0, s: [132, 142, 0]},
        {t: 60, s: [146, 134, 0]},
        {t: 120, s: [132, 142, 0]},
      ]),
      scale: {a: 0, k: [88, 88, 100]},
    }),
  ],
};

function precipitation(name, color, size) {
  const layers = [
    layer({
      name: 'cloud',
      ind: 6,
      shapes: cloudShapes([0.9, 0.94, 1, 1]),
      position: vectorKeys([
        {t: 0, s: [120, 78, 0]},
        {t: 60, s: [120, 70, 0]},
        {t: 120, s: [120, 78, 0]},
      ]),
      scale: {a: 0, k: [78, 78, 100]},
    }),
  ];
  const drops = [
    [58, 0],
    [96, -28],
    [132, -8],
    [168, -36],
    [196, -16],
  ];
  drops.forEach(([x, start], index) => {
    layers.push(
      layer({
        name: `drop${index}`,
        ind: 5 - index,
        shapes: fallingDot(color, size),
        position: vectorKeys([
          {t: 0, s: [x, 118, 0]},
          {t: 70, s: [x, 214, 0]},
          {t: 71, s: [x, 108, 0]},
          {t: 120, s: [x, 150, 0]},
        ]),
        opacity: scalarKeys([
          {t: 0, s: 0},
          {t: 10, s: 100},
          {t: 58, s: 100},
          {t: 70, s: 0},
          {t: 120, s: 80},
        ]),
        start,
      }),
    );
  });
  return {
    v: '5.8.1',
    fr: 30,
    ip: 0,
    op: 120,
    w: 240,
    h: 240,
    nm: name,
    ddd: 0,
    assets: [],
    layers,
  };
}

const storm = {
  v: '5.8.1',
  fr: 30,
  ip: 0,
  op: 120,
  w: 240,
  h: 240,
  nm: 'storm',
  ddd: 0,
  assets: [],
  layers: [
    layer({
      name: 'cloud',
      ind: 2,
      shapes: cloudShapes([0.82, 0.86, 0.95, 1]),
      position: {a: 0, k: [120, 92, 0]},
      scale: {a: 0, k: [90, 90, 100]},
    }),
    layer({
      name: 'bolt',
      ind: 1,
      shapes: [
        {
          ty: 'sh',
          ks: {
            a: 0,
            k: {
              c: true,
              v: [
                [-6, -36],
                [16, -6],
                [2, -6],
                [10, 48],
                [-12, 4],
                [2, 4],
              ],
              i: [
                [0, 0],
                [0, 0],
                [0, 0],
                [0, 0],
                [0, 0],
                [0, 0],
              ],
              o: [
                [0, 0],
                [0, 0],
                [0, 0],
                [0, 0],
                [0, 0],
                [0, 0],
              ],
            },
          },
          nm: 'bolt',
        },
        fill([1, 0.86, 0.25, 1]),
      ],
      position: {a: 0, k: [128, 168, 0]},
      opacity: scalarKeys([
        {t: 0, s: 0},
        {t: 18, s: 0},
        {t: 22, s: 100},
        {t: 30, s: 15},
        {t: 36, s: 100},
        {t: 48, s: 0},
        {t: 120, s: 0},
      ]),
    }),
  ],
};

const fog = {
  v: '5.8.1',
  fr: 30,
  ip: 0,
  op: 120,
  w: 240,
  h: 240,
  nm: 'fog',
  ddd: 0,
  assets: [],
  layers: [0, 1, 2, 3].map(index =>
    layer({
      name: `band${index}`,
      ind: index + 1,
      shapes: [rect(150 - index * 12, 16, 8, 0, 0), fill([0.92, 0.95, 0.98, 1])],
      position: vectorKeys([
        {t: 0, s: [100 + (index % 2) * 28, 70 + index * 34, 0]},
        {t: 60, s: [140 - (index % 2) * 28, 70 + index * 34, 0]},
        {t: 120, s: [100 + (index % 2) * 28, 70 + index * 34, 0]},
      ]),
      opacity: {a: 0, k: 80 - index * 8},
    }),
  ),
};

const files = {
  sun,
  moon,
  cloud,
  partly,
  rain: precipitation('rain', [0.55, 0.78, 1, 1], 8),
  snow: precipitation('snow', [1, 1, 1, 1], 12),
  storm,
  fog,
};

for (const [name, animation] of Object.entries(files)) {
  fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(animation));
}
