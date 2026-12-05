import { describe, expect, it } from 'vitest';
import { shouldWarnBeforeClosing } from './ApplicationModal';
import { getExternalUrl } from '@/lib/externalUrl';

describe('shouldWarnBeforeClosing', () => {
  it('allows closing when the form and interview editor have no unsaved work', () => {
    expect(shouldWarnBeforeClosing({
      isDirty: false,
      isInterviewEditorOpen: false,
    })).toBe(false);
  });

  it('warns when the application form has unsaved changes', () => {
    expect(shouldWarnBeforeClosing({
      isDirty: true,
      isInterviewEditorOpen: false,
    })).toBe(true);
  });

  it('warns when the interview editor is open', () => {
    expect(shouldWarnBeforeClosing({
      isDirty: false,
      isInterviewEditorOpen: true,
    })).toBe(true);
  });
});

describe('getExternalUrl', () => {
  it('returns trimmed HTTP and HTTPS links', () => {
    expect(getExternalUrl(' https://example.com/jobs/123 ')).toBe('https://example.com/jobs/123');
    expect(getExternalUrl('http://example.com/apply')).toBe('http://example.com/apply');
  });

  it('rejects empty and non-web links', () => {
    expect(getExternalUrl('')).toBeUndefined();
    expect(getExternalUrl('javascript:alert(1)')).toBeUndefined();
  });
});
