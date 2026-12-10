// Cat definitions. Add your own cat by copying one of these entries and
// changing the colors. Keys are explained at the top of ../sprites.js.
// Tip: for a cat without stripes, give `s` the same color as `f`.
// The menu lists the cats in this order. Keep the ids (keys): they're saved as the user's choice.

// Mimi: short-haired cats.
const MIMI = {
  white: {
    name: "Mimi - White",
    palette: {
      o: "#4a4248",
      f: "#f6f3ef",
      s: "#f6f3ef",
      b: "#ffffff",
      e: "#c99c4e",
      w: "#ffffff",
      p: "#f2a0aa",
    },
  },
  black: {
    name: "Mimi - Black",
    palette: {
      o: "#050507",
      f: "#24242b",
      s: "#24242b",
      b: "#24242b",
      e: "#e8b830",
      w: "#ffffff",
      p: "#8a5560",
    },
  },
  ginger: {
    name: "Mimi - Ginger",
    palette: {
      o: "#2b1a12",
      f: "#ec9a45",
      s: "#c06a26",
      b: "#fbe6c8",
      e: "#7bb33a",
      w: "#ffffff",
      p: "#f2939f",
    },
  },
  tuxedo: {
    name: "Mimi - Tuxedo",
    palette: {
      o: "#0d0d12",
      f: "#2a2a33",
      s: "#2a2a33",
      b: "#f4f4f4",
      e: "#e0c23c",
      w: "#ffffff",
      p: "#f2939f",
    },
  },
  gray: {
    name: "Mimi - Gray",
    palette: {
      o: "#1d1f24",
      f: "#9aa0a8",
      s: "#6b7078",
      b: "#e8e8e8",
      e: "#4aa3c8",
      w: "#ffffff",
      p: "#e8909c",
    },
  },
};

// Pheobe: long-haired cats (Norwegian Forest style). `coat: "long"` adds ear tufts,
// a neck ruff and a bushy tail.
const PHEOBE = {
  "forest-white": {
    name: "Pheobe - White",
    coat: "long",
    palette: {
      o: "#4a4248",
      f: "#f6f3ef",
      s: "#f6f3ef",
      b: "#ffffff",
      e: "#5aa9e6",
      w: "#ffffff",
      p: "#f2a0aa",
    },
  },
  "forest-black": {
    name: "Pheobe - Black",
    coat: "long",
    palette: {
      o: "#050507",
      f: "#24242b",
      s: "#24242b",
      b: "#24242b",
      e: "#e8b830",
      w: "#ffffff",
      p: "#8a5560",
    },
  },
  forest: {
    name: "Pheobe - Brown",
    coat: "long",
    palette: {
      o: "#24170f",
      f: "#9a7650",
      s: "#4f3825",
      b: "#f3ece0",
      e: "#c8b02e",
      w: "#ffffff",
      p: "#e8909c",
    },
  },
  silver: {
    name: "Pheobe - Silver",
    coat: "long",
    palette: {
      o: "#1c1f24",
      f: "#c3c8ce",
      s: "#626a73",
      b: "#f5f5f5",
      e: "#8fbf3a",
      w: "#ffffff",
      p: "#e8909c",
    },
  },
  bear: {
    name: "Pheobe - Gray Fluff",
    coat: "long",
    palette: {
      o: "#151311",
      f: "#5f5a53",
      s: "#2f2b27",
      b: "#b8b0a4",
      e: "#bdb865",
      w: "#ffffff",
      p: "#c98a8f",
    },
  },
};

// Sphynx: hairless, with its own drawings (`coat: "sphynx"`). Same skin, different eyes.
export const SPHYNX_SKIN = {
  o: "#4a2c2a",
  f: "#e9bfac",
  s: "#c9937f", // skin folds
  b: "#f3d4c5",
  w: "#ffffff",
  p: "#e68d98",
};

const SPHYNX = {
  "sphynx-blue": {
    name: "Sphynx - Blue",
    coat: "sphynx",
    palette: { ...SPHYNX_SKIN, e: "#4fa3e0" },
  },
  "sphynx-green": {
    name: "Sphynx - Green",
    coat: "sphynx",
    palette: { ...SPHYNX_SKIN, e: "#62b83c" },
  },
};

export const CATS = { ...MIMI, ...PHEOBE, ...SPHYNX };

export const DEFAULT_CAT = "ginger";
