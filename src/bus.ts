// A small typed event bus: how the tree, the panels and the features talk without importing one another.
import type { TreeNode } from './types';

export interface Events {
  /** The pointer is over this node (null when it leaves). */
  hover: TreeNode | null;
  /** The current node changed. */
  select: TreeNode | null;
  /** The tree was laid out and drawn again. */
  rendered: undefined;
  /** A relationship was worked out: the answer in words (again when its wording improves); null when it goes. */
  answer: { title: string; text: string } | null;
  /** The skin changed; the payload is the theme id. */
  theme: string;
}

type Handler<T> = (payload: T) => void;

export class Bus {
  private handlers = new Map<keyof Events, Set<Handler<never>>>();

  /** Subscribes; the function returned unsubscribes. */
  on<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) this.handlers.set(event, (set = new Set()));
    set.add(handler);
    return () => set.delete(handler);
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    this.handlers.get(event)?.forEach((handler) => (handler as Handler<Events[K]>)(payload));
  }
}
