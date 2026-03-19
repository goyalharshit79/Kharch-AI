# Email Sync Pipeline — Complete Flow

## What Changed (SDK Migration)

Migrated [vertex.py](file:///d:/Projects/Expense_tracker/server/ai/vertex.py) from the **deprecated** `vertexai.generative_models` SDK to the new **`google-genai`** SDK.

```diff
-from google.cloud import aiplatform
-from vertexai.generative_models import GenerativeModel
-import vertexai
+from google import genai
+from google.genai.types import GenerateContentConfig
```

The client is now initialized once at module level instead of lazily:
```python
_client = genai.Client(
    vertexai=True,
    project=settings.VERTEX_AI_PROJECT_ID,
    location=settings.VERTEX_AI_LOCATION,
)
```

Also added `google-genai>=1.0.0` to [requirements.txt](file:///d:/Projects/Expense_tracker/server/requirements.txt).

---

## End-to-End Email Sync Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend as EmailSyncButton
    participant API as FastAPI Server
    participant Gmail as Gmail API
    participant DB as Supabase
    participant AI as Vertex AI (Gemini)

    User->>Frontend: Clicks "Sync Emails"
    Frontend->>API: POST /api/email-sync
    API->>DB: Create job row (status: pending)
    API-->>Frontend: 202 { job_id, status: pending }
    API->>API: Launch background task

    loop Every 2 seconds
        Frontend->>API: GET /api/email-sync/status
        API->>DB: Read latest job row
        API-->>Frontend: { status, progress... }
    end

    Note over API,Gmail: Background Pipeline
    API->>Gmail: Fetch batch (15 emails)
    Gmail-->>API: emails + nextPageToken
    API->>DB: Upsert emails into emails table

    loop For each email
        API->>AI: Parse email (subject + body)
        AI-->>API: { is_transaction, transactions[] }
        alt Is a transaction email
            API->>DB: Insert into transactions table
        else Not a transaction
            Note over API: Skip (increment counter)
        end
    end

    API->>DB: Update job → status: complete
    Frontend->>API: DELETE /api/email-sync/jobs/{id}
    API->>DB: Delete job row
```

---

## Step-by-Step Breakdown

### Step 1: User Clicks "Sync Emails"

**File:** [EmailSyncButton.jsx](file:///d:/Projects/Expense_tracker/client/src/components/EmailSyncButton.jsx)

The button is in the Ledger page. When clicked, it calls [handleSync()](file:///d:/Projects/Expense_tracker/client/src/components/EmailSyncButton.jsx#57-71) which:
1. Sets the UI state to `syncing`
2. Calls [startEmailSync()](file:///d:/Projects/Expense_tracker/client/src/lib/emailSync.js#3-17) from [emailSync.js](file:///d:/Projects/Expense_tracker/client/src/lib/emailSync.js)
3. Starts a polling interval (every 2s) to check job status

### Step 2: Frontend Sends POST to Backend

**File:** [emailSync.js](file:///d:/Projects/Expense_tracker/client/src/lib/emailSync.js)

```
POST /api/email-sync
Body: { access_token: "<Google OAuth token>", days_back: 7 }
```

The `access_token` is the user's Google OAuth provider token stored in `localStorage` as `ee_provider_token`. This is obtained during Google Sign-In via Supabase Auth.

### Step 3: Backend Creates Job & Launches Pipeline

**File:** [email_sync.py](file:///d:/Projects/Expense_tracker/server/routers/email_sync.py) → [start_sync](file:///d:/Projects/Expense_tracker/server/routers/email_sync.py#L16)

The endpoint:
1. Checks for an existing active job (prevents duplicates)
2. Creates a new row in `ai_processing_jobs` table with `status: pending`
3. Launches [run_email_sync()](file:///d:/Projects/Expense_tracker/server/services/pipeline.py#136-194) as a **FastAPI BackgroundTask**
4. Returns **202 Accepted** immediately with the `job_id`

### Step 4: Background Pipeline Fetches Emails

**File:** [pipeline.py](file:///d:/Projects/Expense_tracker/server/services/pipeline.py) → [run_email_sync](file:///d:/Projects/Expense_tracker/server/services/pipeline.py#L135)

The pipeline runs in the background and:
1. Updates job status to `fetching_emails`
2. Calls [fetch_email_batch](file:///d:/Projects/Expense_tracker/server/services/gmail.py#L133) to get up to 15 emails from Gmail
3. Uses the user's OAuth access token + the Gmail API query `category:primary newer_than:7d`
4. Loops through pages of results (15 at a time) until no more emails

### Step 5: Emails Are Stored in Supabase

**File:** [pipeline.py](file:///d:/Projects/Expense_tracker/server/services/pipeline.py) → [_process_batch](file:///d:/Projects/Expense_tracker/server/services/pipeline.py#L41)

Each batch of emails is **upserted** into the `emails` table (deduplicated by `user_id + gmail_message_id`). Fields stored: `subject`, [body](file:///d:/Projects/Expense_tracker/server/services/gmail.py#47-77), `sender`, `received_at`.

> **Note:** Email cleanup after processing is currently **disabled for testing** — emails remain in the DB.

### Step 6: AI Parses Each Email

**File:** [vertex.py](file:///d:/Projects/Expense_tracker/server/ai/vertex.py) → [parse_email_expenses](file:///d:/Projects/Expense_tracker/server/ai/vertex.py#L27)

For each email, the pipeline calls [parse_email_expenses(subject, body)](file:///d:/Projects/Expense_tracker/server/ai/vertex.py#25-46) which:
1. Sends the email subject + body to **Gemini 2.5 Flash** via Vertex AI
2. Uses a system prompt ([prompts.py](file:///d:/Projects/Expense_tracker/server/ai/prompts.py)) that instructs the model to extract transaction data
3. Requests JSON output (`response_mime_type: application/json`)
4. Returns a structured response:
   ```json
   {
     "is_transaction_email": true/false,
     "transactions": [{ "merchant_name", "amount", "currency", "transaction_date", "category_suggestion", ... }],
     "skip_reason": "..." // if not a transaction
   }
   ```

### Step 7: Transactions Are Saved

**File:** [pipeline.py](file:///d:/Projects/Expense_tracker/server/services/pipeline.py#L74-L118)

For each extracted transaction:
1. **Confidence check** — skip if confidence < 0.5
2. **Validation** — skip if no date or amount ≤ 0
3. **Duplicate check** — skip if same (user, merchant, amount, date) exists
4. **Category resolution** — match AI's category suggestion to the [categories](file:///d:/Projects/Expense_tracker/server/routers/categories.py#10-23) table; if no match, call [categorize_expense](file:///d:/Projects/Expense_tracker/server/ai/vertex.py#L76) for a second AI classification
5. **Insert** into [transactions](file:///d:/Projects/Expense_tracker/server/routers/transactions.py#34-63) table with `source: "email"`

### Step 8: Job Status Updates

After processing each email, the job row in `ai_processing_jobs` is updated with:
- `total_items` — total emails fetched
- `processed_items` — emails processed so far
- `created_transactions` — successful transaction extractions
- `skipped_emails` — non-transaction or failed emails

### Step 9: Frontend Polls & Displays Progress

**File:** [EmailSyncButton.jsx](file:///d:/Projects/Expense_tracker/client/src/components/EmailSyncButton.jsx#L28-L55)

The frontend polls `GET /api/email-sync/status` every 2 seconds:
- Shows a progress bar (processed / total)
- Displays "Fetching emails..." → "AI is scanning emails..." → "Sync complete"
- On completion, calls `onSyncComplete` (which reloads the transaction list)
- After 5 seconds, auto-acknowledges the job (DELETE request removes the job row)

---

## Database Tables Involved

| Table | Purpose |
|---|---|
| `emails` | Temp storage for fetched email content (currently not cleaned up) |
| `ai_processing_jobs` | Tracks sync job status, progress, and errors |
| [transactions](file:///d:/Projects/Expense_tracker/server/routers/transactions.py#34-63) | Final destination for extracted expense data |
| [categories](file:///d:/Projects/Expense_tracker/server/routers/categories.py#10-23) | Category lookup for AI-suggested categories |

---

## Key Config

| Setting | Value | Source |
|---|---|---|
| `VERTEX_AI_MODEL` | `gemini-2.5-flash` | [.env](file:///d:/Projects/Expense_tracker/server/.env) |
| `VERTEX_AI_PROJECT_ID` | `custom-seeker-488306-u6` | [.env](file:///d:/Projects/Expense_tracker/server/.env) |
| `VERTEX_AI_LOCATION` | `us-central1` | [.env](file:///d:/Projects/Expense_tracker/server/.env) |
| Gmail query | `category:primary newer_than:7d` | [gmail.py](file:///d:/Projects/Expense_tracker/server/services/gmail.py#L17) |
| Batch size | 15 emails | [gmail.py](file:///d:/Projects/Expense_tracker/server/services/gmail.py#L19) |
