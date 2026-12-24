// What is sent from one thing to another: when it
// sets out, and what becomes of it where it arrives.

/** Whether one of the two is the other or stands in it. */
const meet = (a, b) => a === b || a.within(b) || b.within(a);

/** The author puts words into the very thing that has just refused them, or that they never reached. */
function reportImpossible(film, node, { to, message: { text, fails } }) {
  if (node !== to && !to.within(node)) return;
  const what = fails.how === 'refused' ? `was refused by ${to.title}` : `never got to ${to.title}`;
  film.problem(
    `"${text}" ${what}, and comes into ${node.title} at the same moment`,
    fails.isCut
      ? '.mend() the line before it is sent, or do not put it there'
      : `leave out ${fails.how}: true, or do not put it there`,
  );
}

export const messages = {
  /**
   * `lands: true`: what is sent is there at its word. The first run
   * of the body tells how long it is on its way; in the next ones it
   * sets out so much earlier, as far as what came before is over.
   */
  lands(on, send) {
    const { cue, limit } = this;
    if (!cue || this.still) return send();
    if (cue.went && !cue.landsAt) {
      this.problem(
        `lands: true cannot be kept at "${cue.word}": something else in the same function comes first`,
        'let that happen at an earlier word, or send first',
      );
      return send();
    }
    if (!cue.went) this.t = cue.t - (cue.lead ?? 0);
    if (cue.landing) this.wayToLand = cue.landing.ways[cue.ways.length];
    else this.limit = Infinity;
    const made = send();
    const way = this.events.findLast((e) => e.kind === 'journey' && e.cue === cue)?.d;
    this.wayToLand = null;
    this.limit = limit;
    if (way) {
      cue.ways.push(way);
      cue.landsAt = this.t;
      cue.on.add(this.nodes.indexOf(on));
    } else {
      this.t = Math.max(this.t, cue.t);
    }
    return made;
  },

  /**
   * When a message from `from` on this link sets out. In one function,
   * messages on different links leave together; on the same link, on from
   * where one arrived, or after another change, one after the other.
   */
  together(link, from) {
    const { volley } = this;
    if (!volley || volley.cue !== this.cue || this.t !== volley.end) return this.t;
    if (volley.links.includes(link) || volley.to.some((x) => meet(x, from))) return this.t;
    const isOther = ({ node, kind }) =>
      node && kind !== 'journey' && kind !== 'enter' && !volley.to.some((x) => meet(x, node));
    return this.events.slice(volley.events).some(isOther) ? this.t : volley.start;
  },

  /** A message is at the end of its way to `to`. `message.fails` says when it did not get in there. */
  sent(link, to, message) {
    const { t, d } = this.events.findLast((e) => e.kind === 'journey' && e.node === link);
    this.landed = { to, message, t: t + d };
    const reached = message.fails?.how === 'lost' ? [] : [to];
    const { volley } = this;
    if (volley && volley.cue === this.cue && t < volley.end && !volley.links.includes(link)) {
      volley.links.push(link);
      volley.to.push(...reached);
      volley.end = Math.max(volley.end, this.t);
      volley.events = this.events.length;
      this.t = volley.end;
      return;
    }
    this.volley = {
      cue: this.cue,
      start: t,
      end: this.t,
      links: [link],
      to: reached,
      events: this.events.length,
    };
  },

  /**
   * The message with these words that has just arrived at
   * this part, ready to become what the part makes of it:
   * `this.kid(item(words), { from: rig.film.delivered(this, words) })`. Nothing when none did.
   */
  delivered(node, words) {
    const { landed } = this;
    if (!landed || !this.cue || landed.used) return undefined;
    const { message } = landed;
    if (landed.t < this.t - 0.05 || !meet(landed.to, node)) return undefined;
    if (words !== undefined && message.text !== String(words)) return undefined;
    if (message.fails) {
      if (words !== undefined) reportImpossible(this, node, landed);
      return undefined;
    }
    landed.used = true;
    message.handed = true; // it goes on to its place, and not in behind the edge
    const way = message.tracks.go?.keys.at(-1);
    if (way?.d) way.ease = (p) => p ** 1.35;
    this.taken(message, this.t);
    return message;
  },
};
