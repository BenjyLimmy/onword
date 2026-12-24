/** Ends a command with a message for the author, which is shown without a stack. */
export class Stop extends Error {
  constructor(what, code = 2) {
    super(what);
    this.code = code;
  }
}
