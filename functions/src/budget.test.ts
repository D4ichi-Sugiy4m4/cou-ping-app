import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  handleBudgetNotification,
  hasReachedBudget,
  type BillingApi,
} from "./budget.js";

const silentLogger = { info() {}, warn() {}, error() {} };

function fakeBilling(enabled: boolean) {
  const calls: string[] = [];
  const api: BillingApi = {
    async isBillingEnabled() {
      return enabled;
    },
    async disableBilling(projectName) {
      calls.push(projectName);
    },
  };
  return { api, calls };
}

describe("hasReachedBudget", () => {
  it("is false below the budget", () => {
    assert.equal(hasReachedBudget({ costAmount: 499, budgetAmount: 500 }), false);
  });
  it("is true at exactly the budget", () => {
    assert.equal(hasReachedBudget({ costAmount: 500, budgetAmount: 500 }), true);
  });
  it("is true above the budget", () => {
    assert.equal(hasReachedBudget({ costAmount: 812.3, budgetAmount: 500 }), true);
  });
  it("is false when amounts are missing or the budget is zero", () => {
    assert.equal(hasReachedBudget({}), false);
    assert.equal(hasReachedBudget({ costAmount: 10, budgetAmount: 0 }), false);
  });
});

describe("handleBudgetNotification", () => {
  const base = { projectId: "demo", logger: silentLogger };

  it("keeps billing when under budget", async () => {
    const { api, calls } = fakeBilling(true);
    const result = await handleBudgetNotification(
      { costAmount: 100, budgetAmount: 500 },
      { ...base, dryRun: false, billing: api },
    );
    assert.equal(result, "under-budget");
    assert.deepEqual(calls, []);
  });

  it("disables billing when the budget is reached", async () => {
    const { api, calls } = fakeBilling(true);
    const result = await handleBudgetNotification(
      { costAmount: 500, budgetAmount: 500 },
      { ...base, dryRun: false, billing: api },
    );
    assert.equal(result, "disabled");
    assert.deepEqual(calls, ["projects/demo"]);
  });

  it("does nothing in dry-run mode", async () => {
    const { api, calls } = fakeBilling(true);
    const result = await handleBudgetNotification(
      { costAmount: 600, budgetAmount: 500 },
      { ...base, dryRun: true, billing: api },
    );
    assert.equal(result, "dry-run");
    assert.deepEqual(calls, []);
  });

  it("still disables billing when reading billing info fails", async () => {
    const { api, calls } = fakeBilling(true);
    api.isBillingEnabled = async () => {
      throw new Error("permission denied");
    };
    const result = await handleBudgetNotification(
      { costAmount: 500, budgetAmount: 500 },
      { ...base, dryRun: false, billing: api },
    );
    assert.equal(result, "disabled");
    assert.deepEqual(calls, ["projects/demo"]);
  });

  it("does nothing when billing is already disabled", async () => {
    const { api, calls } = fakeBilling(false);
    const result = await handleBudgetNotification(
      { costAmount: 600, budgetAmount: 500 },
      { ...base, dryRun: false, billing: api },
    );
    assert.equal(result, "already-disabled");
    assert.deepEqual(calls, []);
  });
});
