import { describe, expect, it } from 'vitest';
import {
  UpdateApplicationSchema,
  UpdateCompanyWatchlistEntrySchema,
  UpdateInterviewSchema,
  UpdateJobSchema,
  UpdateRadarCriteriaSchema,
  UpdateTaskSchema,
} from '@internship-tracker/shared';

describe('partial update schemas', () => {
  it.each([
    ['application', UpdateApplicationSchema],
    ['watchlist entry', UpdateCompanyWatchlistEntrySchema],
    ['interview', UpdateInterviewSchema],
    ['job', UpdateJobSchema],
    ['radar criteria', UpdateRadarCriteriaSchema],
    ['task', UpdateTaskSchema],
  ] as const)('leaves omitted %s fields untouched', (_name, schema) => {
    expect(schema.parse({})).toEqual({});
  });

  it('accepts explicit changes and rejects invalid values', () => {
    expect(UpdateTaskSchema.parse({ notes: null })).toEqual({ notes: null });
    expect(UpdateTaskSchema.safeParse({ priority: 'invalid' }).success).toBe(false);
    expect(UpdateApplicationSchema.parse({ source_metadata: { imported: true } }))
      .toEqual({ source_metadata: { imported: true } });
  });
});
