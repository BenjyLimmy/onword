// Several pieces of one part, addressed as one: a stretch of code, a row of a table.

import { part } from './define.js';
import { together } from './many.js';
import { Node } from './node.js';

const SPAN = part('piece', { props: {} }).def;
export class Span extends Node {
  constructor(owner, nodes) {
    super(SPAN, []);
    this.owner = owner;
    this.nodes = nodes;
    this.maker = owner;
    this.site = owner.site;
    for (const verb of Object.keys(nodes[0].def.verbs ?? {})) {
      if (!(verb in this) && nodes.every((n) => n.def.verbs?.[verb])) {
        this[verb] = (...given) => {
          const out = together(nodes, verb, given, this);
          return out === this || out?.isMany || out instanceof Node ? this : out;
        };
      }
    }
  }
  set(props, options) {
    for (const n of this.nodes) n.set(props, options);
    return this;
  }
  to(v) {
    for (const n of this.nodes) n.to(v);
    return this;
  }
  reset() {
    for (const n of this.nodes) n.reset();
    return this;
  }
  get text() {
    return this.nodes.map((n) => n.text).join(' ');
  }
  get title() {
    return `"${this.text}" in ${this.owner.title}`;
  }
  get readyAt() {
    return this.owner.readyAt;
  }
}
