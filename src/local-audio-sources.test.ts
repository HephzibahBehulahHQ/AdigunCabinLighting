import {describe, expect, it, vi} from 'vitest';
import {LocalAudioSources} from './local-audio-sources';

describe('local audio source ownership', () => {
  it('uses only registered blobs, independently of editable metadata or copies', () => {
    const sources = new LocalAudioSources();
    const cue = {title:'Cabin music',objectUrl:'https://example.invalid/audio.wav'};
    expect(sources.get(cue)).toBeUndefined();
    sources.register(cue, new Blob(['recording'], {type:'audio/wav'}));
    const source = sources.get(cue);
    expect(source).toMatch(/^blob:/);
    cue.objectUrl = 'https://example.invalid/another.wav';
    expect(sources.get(cue)).toBe(source);
    expect(sources.get({...cue})).toBeUndefined();
    expect(new LocalAudioSources().get(cue)).toBeUndefined();
    sources.clear();
  });

  it('revokes replaced, removed and retired sources exactly once', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    try {
      const sources = new LocalAudioSources(), cue = {}, other = {};
      sources.register(cue, new Blob(['one']));
      const first = sources.get(cue);
      sources.register(cue, new Blob(['replacement']));
      expect(revoke).toHaveBeenCalledWith(first);
      const replacement = sources.get(cue);
      sources.release(cue);
      sources.release(cue);
      expect(sources.get(cue)).toBeUndefined();
      expect(revoke).toHaveBeenCalledWith(replacement);
      sources.register(other, new Blob(['other']));
      const last = sources.get(other);
      sources.clear();
      sources.clear();
      expect(sources.get(other)).toBeUndefined();
      expect(revoke).toHaveBeenCalledWith(last);
      expect(revoke).toHaveBeenCalledTimes(3);
    } finally { revoke.mockRestore(); }
  });
});
