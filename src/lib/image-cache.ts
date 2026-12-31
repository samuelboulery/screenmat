type ImageSize = { naturalWidth: number; naturalHeight: number }
const weight = (image: ImageSize) => image.naturalWidth * image.naturalHeight * 4

/** Les promesses terminées ne doivent pas conserver les images évincées.
 *  Le budget couvre le cache RGBA, indépendamment des scènes en cours. */
export class ImageCache<K, T extends ImageSize> {
  private readonly images = new Map<K, T>()
  private readonly pending = new Map<K, Promise<T>>()
  private readonly budget: number
  private bytes = 0

  constructor(budget = 96 * 1024 * 1024) {
    this.budget = budget
  }

  get(key: K): T | undefined {
    const image = this.images.get(key)
    if (image) {
      this.images.delete(key)
      this.images.set(key, image)
    }
    return image
  }

  load(key: K, decode: () => Promise<T>): Promise<T> {
    const known = this.get(key)
    if (known) return Promise.resolve(known)
    const loading = this.pending.get(key)
    if (loading) return loading
    const task = decode().then(image => {
      const size = weight(image)
      if (size > this.budget) return image
      for (const [oldest, old] of this.images) {
        if (this.bytes + size <= this.budget) break
        this.bytes -= weight(old)
        this.images.delete(oldest)
      }
      this.bytes += size
      this.images.set(key, image)
      return image
    }).finally(() => this.pending.delete(key))
    this.pending.set(key, task)
    return task
  }
}
