// What is sent from one thing to another: when it
// sets out, and what becomes of it where it arrives.

/** What is so near in time belongs together. */
const SAME_MOMENT_S = 0.05;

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
    if (this.landed[0]?.cue !== this.cue) this.landed = [];
    this.landed.push({ to, message, t: t + d, cue: this.cue });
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

  /** Whether a message has just arrived at one of these: what they do now is its effect. */
  isAnswering(nodes) {
    const isNow = ({ cue, t }) => cue && cue === this.cue && Math.abs(this.t - t) < SAME_MOMENT_S;
    return this.landed.some((one) => isNow(one) && nodes.some((node) => meet(one.to, node)));
  },

  /**
   * When what is done to this thing now happens: at once. But of several messages that were on their
   * way together each has its effect where it arrives, and does not wait for the last one.
   */
  reachedAt(node) {
    const { volley } = this;
    if (!volley || volley.cue !== this.cue || volley.end !== this.t) return this.t;
    const own = this.landed.filter(({ to, t }) => t >= volley.start && meet(to, node));
    return own.length ? Math.min(this.t, Math.max(...own.map(({ t }) => t))) : this.t;
  },

  /**
   * `act` brings something with these words into the box. When a message has brought the words, that
   * is so from its arrival on, also where others were on their way before the author came to it:
   * send('a'), send('b'), push('a'), push('b').
   */
  asItCame(box, words, act) {
    const isMeant = ({ cue, used, to, message, t }) =>
      cue === this.cue &&
      !used &&
      !message.fails &&
      message.text === String(words) &&
      meet(to, box) &&
      t < this.t - SAME_MOMENT_S;
    const came = this.cue && !this.still ? this.landed.find(isMeant) : undefined;
    // one after the other, as they are written
    const start = Math.max(came?.t ?? this.t, box.members.keys.at(-1)?.t ?? 0);
    if (!came || start >= this.t) return act();
    const { t } = this;
    this.t = start;
    this.brings = came;
    const made = act();
    this.brings = null;
    this.t = Math.max(t, this.t);
    return made;
  },

  /**
   * The message that has just arrived at this part, ready to become what the part makes of it:
   * `this.kid(item(words), { from: rig.film.delivered(this, words) })`. With `words` only one that
   * says the same, also one that came to a thing in this part. Each message becomes one thing, the
   * first that was sent the first one. Nothing when none came.
   */
  delivered(node, words) {
    if (!this.cue || this.landed[0]?.cue !== this.cue) return undefined;
    const since = this.volley?.end === this.t ? this.volley.start : this.t - SAME_MOMENT_S;
    const isIn = (to) => node === to || node.within(to);
    const isHere = ({ t, to, used, message }) =>
      !used &&
      (t >= since || message === this.brings?.message) &&
      (words === undefined ? isIn(to) : meet(to, node) && message.text === String(words));
    const landed = this.landed.find(isHere);
    if (!landed) return undefined;
    const { message } = landed;
    if (message.fails) {
      if (words !== undefined) reportImpossible(this, node, landed);
      return undefined;
    }
    landed.used = true;
    message.handed = landed.t; // it goes on to its place, and not in behind the edge
    this.taken(message, this.t);
    return message;
  },
};
