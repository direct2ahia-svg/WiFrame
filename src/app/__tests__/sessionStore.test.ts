import { describe, it, expect, beforeEach } from 'vitest';
import { savePromptHistory, getPromptHistory, clearPromptHistory } from '../sessionStore';

describe('sessionStore prompt history', () => {
  beforeEach(() => {
    clearPromptHistory();
  });

  it('saves and retrieves prompt history entries', () => {
    const entry = { id: 't1', ts: Date.now(), prompt: 'Test prompt', model: 'm', endpoint: 'e' };
    savePromptHistory(entry as any);
    const arr = getPromptHistory();
    expect(arr.length).toBe(1);
    expect(arr[0].prompt).toBe('Test prompt');
  });

  it('limits stored entries to 200', () => {
    clearPromptHistory();
    for (let i = 0; i < 210; i++) {
      savePromptHistory({ id: `t${i}`, ts: Date.now(), prompt: `p${i}` } as any);
    }
    const arr = getPromptHistory();
    expect(arr.length).toBeLessThanOrEqual(200);
  });
});
