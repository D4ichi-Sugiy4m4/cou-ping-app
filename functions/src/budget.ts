// 予算の通知を受けて、プロジェクトから請求先アカウントを外す（Blazeを解除する）処理。
// Cloud Functions への依存を持たせず、テストしやすいようにここに分けている。

// Cloud Billing の予算通知（Pub/Sub）のメッセージ本文。使う項目だけを定義している。
// 通知は、しきい値を超えたときだけでなく、1日に何度も送られてくる。
export interface BudgetNotification {
  budgetDisplayName?: string;
  // 今の予算期間（今月）にかかった金額
  costAmount?: number;
  // 予算の金額
  budgetAmount?: number;
  currencyCode?: string;
  // 超えたしきい値を、予算に対する割合で表したもの（0.5 = 50%、1.0 = 100%）。
  // 予算に設定したしきい値のうち、超えた中で一番大きいものが入る。
  // しきい値を100%より上（例: 120%）に設定していれば 1.2 のように1を超えることもある。
  // どのしきい値も超えていないときは含まれない。
  // この関数の判定には使っていない（costAmount と budgetAmount で判定する）。
  alertThresholdExceeded?: number;
  costIntervalStart?: string;
}

// 実際の金額が予算（100%）に達したら true。
// 見込み額（forecast）では止めず、実際にかかった金額だけで判断する。
export function hasReachedBudget(notification: BudgetNotification): boolean {
  const { costAmount, budgetAmount } = notification;
  if (typeof costAmount !== "number" || typeof budgetAmount !== "number") {
    return false;
  }
  if (budgetAmount <= 0) return false;
  return costAmount >= budgetAmount;
}

// Cloud Billing API のうち、ここで使う部分
export interface BillingApi {
  isBillingEnabled(projectName: string): Promise<boolean>;
  disableBilling(projectName: string): Promise<void>;
}

export interface Logger {
  info(message: string, data?: object): void;
  warn(message: string, data?: object): void;
  error(message: string, data?: object): void;
}

export type KillSwitchResult =
  | "under-budget"
  | "already-disabled"
  | "dry-run"
  | "disabled";

export async function handleBudgetNotification(
  notification: BudgetNotification,
  deps: {
    projectId: string;
    dryRun: boolean;
    billing: BillingApi;
    logger: Logger;
  },
): Promise<KillSwitchResult> {
  const { projectId, dryRun, billing, logger } = deps;
  const projectName = `projects/${projectId}`;
  const summary = {
    budget: notification.budgetDisplayName,
    costAmount: notification.costAmount,
    budgetAmount: notification.budgetAmount,
    currencyCode: notification.currencyCode,
  };

  if (!hasReachedBudget(notification)) {
    logger.info("Budget not reached; billing stays enabled.", summary);
    return "under-budget";
  }

  // 請求が有効かを確認する。確認に失敗しても、止めるほうを優先して先に進む
  let enabled = true;
  try {
    enabled = await billing.isBillingEnabled(projectName);
  } catch (error) {
    logger.warn("Could not read billing info; trying to disable anyway.", {
      ...summary,
      error: String(error),
    });
  }
  if (!enabled) {
    logger.info("Budget reached, but billing is already disabled.", summary);
    return "already-disabled";
  }

  if (dryRun) {
    logger.warn(
      "Budget reached. DRY RUN: billing would be disabled now.",
      summary,
    );
    return "dry-run";
  }

  await billing.disableBilling(projectName);
  logger.error(
    "Budget reached. Billing has been disabled for the project (Blaze plan removed).",
    { ...summary, projectId },
  );
  return "disabled";
}
