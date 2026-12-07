// Cat definitions. Add your own cat by copying one of these entries and
// changing the colors. Keys are explained at the top of ../sprites.js.
// Tip: for a cat without stripes, give `s` the same color as `f`.

export const CATS = {
  ginger: {
    name: "Ginger (placeholder tabby)",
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
    name: "Tuxedo",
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
    name: "Gray tabby",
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

// Long-haired cats: add `coat: "long"` for ear tufts, a neck ruff and a bushy tail.
Object.assign(CATS, {
  forest: {
    name: "Norwegian Forest (brown tabby)",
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
    name: "Norwegian Forest (silver)",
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
    name: "Norwegian Forest (black & white)",
    coat: "long",
    palette: {
      o: "#0b0b10",
      f: "#26262e",
      s: "#26262e",
      b: "#f6f6f6",
      e: "#e0b83c",
      w: "#ffffff",
      p: "#f2939f",
    },
  },
});

export const DEFAULT_CAT = "ginger";
