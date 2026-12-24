/** What building a film told its author, before any check. */
export const toldBy = (film) => film.problems.map((problem) => problem.what);
