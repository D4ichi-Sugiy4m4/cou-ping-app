# 予算超過時の課金自動停止（キルスイッチ）

今月の料金が予算（500円）の100%に達したら、プロジェクトから請求先アカウントを自動で外し、Blazeプランを解除します。異常なアクセスなどで料金が膨らみ続けるのを防ぐための仕組みです。

## しくみ

```
Cloud Billing の予算（500円）
  └─ 通知（1日に数回）→ Pub/Sub トピック billing-budget-alerts
       └─ Cloud Functions: stopBillingOnBudgetExceeded（asia-northeast1）
            実際の金額(costAmount) ≧ 予算(budgetAmount) なら
            → Cloud Billing API でプロジェクトから請求先を外す
```

- コード: `functions/src/index.ts`（関数の定義）、`functions/src/budget.ts`（判定と停止の処理）
- 判定には見込み額ではなく、実際にかかった金額だけを使います。
- 関数は専用のサービスアカウント `billing-kill-switch@<プロジェクトID>.iam.gserviceaccount.com` で動かします。このアカウントには「請求先を外す」権限だけを持たせます。

## 停止したときに起きること

- App Hosting、Cloud Functions、Cloud Scheduler、Cloud Vision、Cloud Storage が止まります（アプリは表示されず、通知も届かなくなります）。
- Firestore と Firebase Auth のデータは残ります（Sparkプランの無料枠の範囲で動きます）。
- Cloud Storage の画像や Secret Manager の値は、復元できない形で消える可能性があります。秘密の値は別の場所にも控えておいてください。
- 予算の集計には数時間の遅れがあるため、止まるまでに多少は予算を超えます。

## セットアップ

以下は手元のPCで、プロジェクトのオーナー権限を持つアカウントで実行します。

最初に、プロジェクトIDをシェルの変数に入れておきます。以降のコマンドはこの変数を使うので、そのままコピーして実行できます。

```bash
export PROJECT_ID=<自分のプロジェクトID>
```

プロジェクトIDは、リポジトリにはコミットしません。`firebase use --add` が作る `.firebaserc` と、`functions/.env.<プロジェクトID>` は、どちらもGitの対象外にしてあります。

なお、プロジェクトIDは秘密の値ではありません。App HostingのURL（`...--<プロジェクトID>.<リージョン>.hosted.app`）や、ブラウザに配るFirebaseの設定にも含まれます。そのため、Secret Managerでは管理しません。

### 1. Firebase CLI の準備

```bash
npm install -g firebase-tools
firebase login
firebase use --add "$PROJECT_ID"
npm --prefix functions install
```

### 2. API の有効化

```bash
gcloud services enable cloudbilling.googleapis.com pubsub.googleapis.com \
  cloudfunctions.googleapis.com run.googleapis.com eventarc.googleapis.com \
  cloudbuild.googleapis.com artifactregistry.googleapis.com \
  --project "$PROJECT_ID"
```

### 3. 専用サービスアカウントの作成と権限付与

関数は専用のサービスアカウントで動かします。`firebase deploy` では自動で作られないため、デプロイの前に作っておきます（ないとデプロイが失敗します）。

```bash
gcloud iam service-accounts create billing-kill-switch \
  --display-name "Billing kill switch" --project "$PROJECT_ID"

SA=billing-kill-switch@$PROJECT_ID.iam.gserviceaccount.com

# プロジェクトの支払い管理者: 請求先アカウントの付け外しができる
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:$SA" --role roles/billing.projectManager

# Pub/Sub の通知で関数を呼び出せるようにする
gcloud projects add-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:$SA" --role roles/run.invoker
```

### 4. 動作確認用の設定でデプロイ

最初は、予算に達しても止めずにログを出すだけの「ドライラン」でデプロイします。

```bash
echo "KILL_SWITCH_DRY_RUN=true" > "functions/.env.$PROJECT_ID"   # .env* はGitの対象外
firebase deploy --only functions
```

トピック `billing-budget-alerts` は、デプロイ時に自動で作られます。

### 5. 予算に Pub/Sub トピックを接続

Google Cloud コンソールの「お支払い」→「予算とアラート」で、既存の予算（500円）を開きます。「通知を管理」の「Pub/Sub トピックをこの予算に接続する」で、このプロジェクトの `billing-budget-alerts` を選んで保存します。

予算の対象（スコープ）は、このプロジェクトだけにしてください。請求先アカウント全体が対象だと、別のプロジェクトの料金でもこのプロジェクトが止まります。

### 6. 動作確認（ドライラン）

予算超過を装ったテストメッセージを送ります。

```bash
gcloud pubsub topics publish billing-budget-alerts --project "$PROJECT_ID" \
  --message '{"budgetDisplayName":"test","costAmount":600,"budgetAmount":500,"currencyCode":"JPY"}'
```

Firebase コンソールの Functions のログに、`DRY RUN: billing would be disabled now.` が出れば成功です。

### 7. 本番の設定に切り替え

```bash
rm "functions/.env.$PROJECT_ID"
firebase deploy --only functions
```

**注意:** 本番の設定のまま手順6のテストメッセージを送ると、本当に請求先が外れます。

## 復旧のしかた

1. 原因（異常なアクセスなど）を確認し、必要なら対処する
2. Firebase コンソールでプロジェクトを Blaze プランに戻す（請求先アカウントを付け直す）
3. App Hosting の再ロールアウトや `firebase deploy` で、アプリと関数が動いているか確認する

同じ月のうちに戻すと、予算をすでに超えているため、次の予算通知でまた止まります。その月の間だけ予算の金額を上げるか、翌月まで待ってください。
