// Which of its states a drawing reads. Nobody asks while a film is drawn: `check` puts the names that it looks for into `unread`.

/** The state as a drawing is given it. A name that it reads is no longer among the `unread` ones of the picture; one that takes all of them has read all. */
export function watched({ unread }, s) {
  if (!unread?.size) return s;
  const isRead = (of) => (state, name) => {
    unread.delete(name);
    return of(state, name);
  };
  return new Proxy(s, {
    get: isRead(Reflect.get),
    has: isRead(Reflect.has),
    ownKeys(state) {
      unread.clear();
      return Reflect.ownKeys(state);
    },
  });
}
