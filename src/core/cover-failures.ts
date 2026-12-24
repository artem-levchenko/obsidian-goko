import type { TileModel } from "./tile";

type Shown = Pick<TileModel, "id" | "signature" | "filePath" | "remote">;

/**
 * The covers the wall cannot show, so a card can stand on the next thing its
 * note holds instead of leaving the wall.
 *
 * Nothing in the cache says that a jpg a note embeds is still in the vault:
 * the card reads it off its path, and a deleted one is found out only when it
 * does not load. The card used to go with it, on every launch, although the
 * clipping was still there. Two things are known here instead. A cover that
 * did not load is remembered by its signature, so another cover of the same
 * note, or the same one once archiving has fetched it, is not held against
 * it. A file the vault has lost is remembered by its path, since nothing has
 * to be tried to know that it is gone.
 *
 * It lasts as long as the wall is open, as a file that would not load today
 * may load tomorrow.
 */
export class CoverFailures {
  /** Note path → the signature of each cover that did not load → its file or address. */
  private failed = new Map<string, Map<string, string>>();
  private gone = new Set<string>();
  /**
   * The names of those files. An embed that names its file alone is recorded
   * as the path it leads to, and once the file is deleted it leads nowhere
   * and is recorded as written: the cover asked about is `a.png` then, not
   * the `Attachments/a.png` that was lost.
   */
  private goneNames = new Set<string>();

  /** @param exists whether the vault holds a file at this path. */
  constructor(private exists: (path: string) => boolean) {}

  /** Records a cover that did not load. False when that was already known. */
  add(tile: Shown): boolean {
    const covers = this.failed.get(tile.id) ?? new Map<string, string>();
    this.failed.set(tile.id, covers);
    if (covers.has(tile.signature)) return false;
    covers.set(tile.signature, tile.filePath);
    return true;
  }

  /** The vault does not have this file any more. False when that was already known. */
  lost(path: string): boolean {
    if (this.gone.has(path)) return false;
    this.gone.add(path);
    this.goneNames.add(nameOf(path));
    return true;
  }

  /**
   * A file has appeared in the vault or changed there: restored from the
   * trash, or brought by a sync that delivered the note first, perhaps in
   * more than one write. What was known about a cover made of it no longer
   * holds. True when that changes what a card may show.
   */
  found(path: string): boolean {
    const wasGone = this.gone.delete(path);
    let changed = this.goneNames.delete(nameOf(path)) || wasGone;
    for (const [id, covers] of this.failed) {
      for (const [signature, file] of covers) {
        if (file !== path) continue;
        covers.delete(signature);
        changed = true;
      }
      if (covers.size === 0) this.failed.delete(id);
    }
    return changed;
  }

  /** Whether a card has to pass this cover over. */
  refuses(tile: Shown): boolean {
    if (this.failed.get(tile.id)?.has(tile.signature)) return true;
    if (tile.remote) return false;
    if (this.gone.has(tile.filePath)) return true;
    // Asked of the vault as well, since the link may lead to another file of
    // that name by now.
    return this.goneNames.has(nameOf(tile.filePath)) && !this.exists(tile.filePath);
  }
}

function nameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1).toLowerCase();
}
