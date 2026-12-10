// Cats people make themselves in the "Custom…" window. Kept in the app's local storage
// (shared by the cat window and the editor) as { id: { name, coat, palette } }.
import { CATS } from "./core/cats/index.js";

const KEY = "customCats";

export function customCats() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "{}");
    return list && typeof list === "object" ? list : {};
  } catch {
    return {};
  }
}

/** Built-in cats first, then the user's own, in the order they were added. */
export const allCats = () => ({ ...CATS, ...customCats() });

/** Add or update a cat; returns its id. */
export function saveCustomCat({ id, name, coat, palette }) {
  const list = customCats();
  id ??= "custom-" + Date.now().toString(36);
  list[id] = { name, coat, palette };
  localStorage.setItem(KEY, JSON.stringify(list));
  return id;
}

export function deleteCustomCat(id) {
  const list = customCats();
  delete list[id];
  localStorage.setItem(KEY, JSON.stringify(list));
}
