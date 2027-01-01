import { CloudBillingClient } from "@google-cloud/billing";
import * as logger from "firebase-functions/logger";
import { defineBoolean } from "firebase-functions/params";
import { onMessagePublished } from "firebase-functions/v2/pubsub";
import {
  handleBudgetNotification,
  type BillingApi,
  type BudgetNotification,
} from "./budget.js";

// true にすると、予算に達しても請求先を外さず、ログを出すだけにする（動作確認用）。
// functions/.env.<プロジェクトID> などで KILL_SWITCH_DRY_RUN=true を指定する。
const dryRun = defineBoolean("KILL_SWITCH_DRY_RUN", {
  default: false,
  description:
    "true: 予算に達してもBlazeを解除せず、ログを出すだけにする（動作確認用）",
});

const client = new CloudBillingClient();

const billing: BillingApi = {
  async isBillingEnabled(projectName) {
    const [info] = await client.getProjectBillingInfo({ name: projectName });
    return Boolean(info.billingEnabled);
  },
  async disableBilling(projectName) {
    // 請求先アカウントを空にする = プロジェクトから請求先を外す（Sparkプラン相当になる）
    await client.updateProjectBillingInfo({
      name: projectName,
      projectBillingInfo: { billingAccountName: "" },
    });
  },
};

// 予算の通知を受け取る関数。
// 予算に Pub/Sub トピック「billing-budget-alerts」を接続しておくと、ここに通知が届く。
export const stopBillingOnBudgetExceeded = onMessagePublished<BudgetNotification>(
  {
    topic: "billing-budget-alerts",
    region: "asia-northeast1",
    // 請求先を外す権限（プロジェクトの支払い管理者）だけを持たせた専用のサービスアカウント。
    // デプロイでは自動で作られないので、事前に作成しておく必要がある
    // （手順: docs/billing-kill-switch.md の「3. 専用サービスアカウントの作成と権限付与」）。
    // "名前@" と書くと、デプロイ時に "名前@<プロジェクトID>.iam.gserviceaccount.com" に展開される。
    serviceAccount: "billing-kill-switch@",
    maxInstances: 1,
    // 失敗しても再試行しない。予算の通知は1日に何度も届くので、次の通知で再度判定される
    retry: false,
  },
  async (event) => {
    let notification: BudgetNotification;
    try {
      notification = event.data.message.json;
    } catch {
      logger.warn("Ignored a message that is not JSON.");
      return;
    }

    const projectId = process.env.GCLOUD_PROJECT;
    if (!projectId) {
      throw new Error("GCLOUD_PROJECT is not set.");
    }

    await handleBudgetNotification(notification, {
      projectId,
      dryRun: dryRun.value(),
      billing,
      logger,
    });
  },
);
