import { describe, expect, it } from 'vitest';
import { entitlementsByUserType } from '@/lib/ai/entitlements';

describe('entitlementsByUserType', () => {
  it('limits guests to fewer messages than regular users', () => {
    expect(entitlementsByUserType.guest.maxMessagesPerDay).toBeLessThan(
      entitlementsByUserType.regular.maxMessagesPerDay,
    );
  });

  it('gives every user type at least one available chat model', () => {
    for (const entitlements of Object.values(entitlementsByUserType)) {
      expect(entitlements.availableChatModelIds.length).toBeGreaterThan(0);
      expect(entitlements.maxMessagesPerDay).toBeGreaterThan(0);
    }
  });

  it('only offers chat models that exist', () => {
    const knownModelIds = ['chat-model', 'chat-model-reasoning'];
    for (const entitlements of Object.values(entitlementsByUserType)) {
      for (const modelId of entitlements.availableChatModelIds) {
        expect(knownModelIds).toContain(modelId);
      }
    }
  });
});
