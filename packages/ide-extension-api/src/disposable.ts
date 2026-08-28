export interface Disposable {
  dispose(): void
}

export function toDisposable(fn: () => void): Disposable {
  return { dispose: fn }
}

export class DisposableStore implements Disposable {
  private readonly items: Disposable[] = []

  add<T extends Disposable>(item: T): T {
    this.items.push(item)
    return item
  }

  dispose(): void {
    for (const item of this.items.reverse()) {
      item.dispose()
    }
    this.items.length = 0
  }
}
