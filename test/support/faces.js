const [TEXT, WORDS, FACE] = ['t', 1, 6]; // of a text in the list of what is drawn

/** Every text that is drawn at second t, with the face it is set in: 'ui', 'math' ... */
export function facesAt(film, t) {
  const found = [];
  const search = (item) => {
    if (!Array.isArray(item)) return;
    if (item[0] === TEXT) found.push({ text: item[WORDS], face: item[FACE] });
    for (const inner of item) search(inner);
  };
  search(film.frame(t));
  return found;
}
