/** Browser-created media sources are capabilities, separate from editable metadata. */
export class LocalAudioSources {
  private sources = new WeakMap<object, string>();
  private readonly active = new Set<string>();

  register(cue: object, blob: Blob): void {
    this.release(cue);
    const url = URL.createObjectURL(blob);
    this.sources.set(cue, url);
    this.active.add(url);
  }

  get(cue: object): string | undefined {
    const url = this.sources.get(cue);
    return url && this.active.has(url) ? url : undefined;
  }

  release(cue: object): void {
    const url = this.sources.get(cue);
    this.sources.delete(cue);
    if (url && this.active.delete(url)) URL.revokeObjectURL(url);
  }

  clear(): void {
    for (const url of this.active) URL.revokeObjectURL(url);
    this.active.clear();
    this.sources = new WeakMap();
  }
}
