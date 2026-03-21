# KharchAI MCP Server — Setup Guide

Connect your KharchAI expense tracker to **any AI assistant** that supports the Model Context Protocol (MCP).

---

## What Can It Do?

Once connected, your AI assistant can:

| Tool | What it does |
|------|-------------|
| `authenticate` | Log in with your Supabase JWT token |
| `list_transactions` | View your expenses with filters |
| `add_transaction` | Add new expenses via natural language |
| `update_transaction` | Modify existing transactions |
| `delete_transaction` | Remove transactions |
| `search_transactions` | Advanced search (date range, amount range, merchant) |
| `get_dashboard` | Spending summary, trends, category breakdown |
| `get_spending_by_category` | Category-level analysis with percentages |
| `get_ai_insights` | AI-generated weekly financial analysis (uses Gemini) |
| `get_spending_projections` | AI spending forecasts for 7/15/30 days |
| `get_categories` | List all expense categories |
| `sync_emails` | Import transactions from Gmail |
| `get_sync_status` | Check email sync progress |
| `get_profile` | View your account info |

---

## Prerequisites

1. **Python 3.11+** installed
2. The KharchAI backend `.env` file configured with:
   ```
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   SUPABASE_JWT_SECRET=your-jwt-secret
   ```
3. **Your Supabase User ID** (UUID) — find it in:
   - Supabase Dashboard → Authentication → Users
   - Or from the KharchAI web app: DevTools → Application → Local Storage → `ee_user` → `id`

---

## Install Dependencies

```bash
cd server
pip install -r requirements.txt
```

This installs `mcp[cli]` along with all other backend dependencies.

---

## Setup by Client

### 1. Claude Desktop

Add to your Claude Desktop config file:

**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`
**Mac:** `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "kharchai": {
      "command": "python",
      "args": ["D:/Projects/Expense_tracker/server/mcp_server.py"],
      "env": {
        "MCP_USER_ID": "your-supabase-user-uuid-here"
      }
    }
  }
}
```

> **Replace** the `args` path with your actual server path, and `MCP_USER_ID` with your UUID.

Restart Claude Desktop. You should see "KharchAI" in the MCP tools list.

---

### 2. Claude Code (Terminal)

```bash
claude mcp add kharchai -- python D:/Projects/Expense_tracker/server/mcp_server.py
```

Then set your user ID:
```bash
export MCP_USER_ID="your-supabase-user-uuid"
```

---

### 3. Cursor IDE

Go to **Settings → MCP Servers → Add Server**:

- **Name:** KharchAI
- **Command:** `python`
- **Args:** `D:/Projects/Expense_tracker/server/mcp_server.py`
- **Env:** `MCP_USER_ID=your-supabase-user-uuid`

---

### 4. Any MCP Client (SSE Mode)

For web-based or multi-user setups, run the server in SSE mode:

```bash
cd server
python mcp_server.py --transport sse --port 8001
```

Then connect your client to `http://localhost:8001/sse`.

In SSE mode, call the `authenticate` tool first with your Supabase JWT:
```
authenticate(token="eyJhbGciOi...")
```

---

### 5. ChatGPT / Custom GPTs (via API Bridge)

ChatGPT doesn't natively support MCP, but you can bridge it:

1. Run the MCP server in SSE mode: `python mcp_server.py --transport sse --port 8001`
2. Use an MCP-to-OpenAPI bridge like [mcp-openapi-proxy](https://github.com/nicholasgriffintn/mcp-openapi-proxy)
3. Import the generated OpenAPI spec as a ChatGPT Action

---

## Authentication

### Option A: Environment Variable (Recommended for personal use)

Set `MCP_USER_ID` to your Supabase user UUID. All tools automatically use this identity.

```bash
export MCP_USER_ID="abc12345-6789-def0-1234-567890abcdef"
```

### Option B: JWT Token (For multi-user / SSE mode)

Call the `authenticate` tool at the start of your conversation:

```
> "Authenticate me with this token: eyJhbGciOi..."
```

The server validates the JWT against Supabase, extracts your user ID, and all subsequent tool calls use your identity.

**How to get your JWT:**
1. Open KharchAI web app → log in
2. Open browser DevTools → Application → Local Storage
3. Copy the value of `ee_token`

> ⚠️ JWTs expire after ~1 hour. If you get auth errors, grab a fresh token.

---

## Example Conversations

Once connected, you can talk naturally:

> **"How much did I spend this week?"**
> → Calls `get_dashboard(days=7)`

> **"Add a ₹450 dinner at Barbeque Nation yesterday"**
> → Calls `add_transaction(merchant="Barbeque Nation", amount=450, category="Dining", transaction_date="2026-03-20")`

> **"Show me all my Uber transactions this month"**
> → Calls `search_transactions(query="Uber", start_date="2026-03-01")`

> **"What's my biggest spending category?"**
> → Calls `get_spending_by_category(days=30)`

> **"Give me an AI analysis of my finances"**
> → Calls `get_ai_insights()`

> **"Delete transaction #42"**
> → Calls `delete_transaction(transaction_id=42)`

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| "Not authenticated" error | Set `MCP_USER_ID` env var or call `authenticate` first |
| "Token has expired" | Get a fresh JWT from the web app |
| MCP server won't start | Check that `.env` exists in `server/` with Supabase credentials |
| Tools not showing up | Restart your MCP client after config changes |
| AI insights fail | Ensure `GOOGLE_APPLICATION_CREDENTIALS` points to your GCP service account JSON |

---

## Architecture

```
┌─────────────────┐     stdio/SSE      ┌──────────────┐
│  AI Assistant    │ ◄────────────────► │  MCP Server  │
│  (Claude, etc.)  │     MCP Protocol   │  mcp_server.py│
└─────────────────┘                     └──────┬───────┘
                                               │
                                    ┌──────────┼──────────┐
                                    │          │          │
                               ┌────▼────┐ ┌──▼───┐ ┌───▼────┐
                               │Supabase │ │Vertex│ │ Gmail  │
                               │  (DB)   │ │  AI  │ │  API   │
                               └─────────┘ └──────┘ └────────┘
```

The MCP server connects directly to Supabase (using the service role key) and Vertex AI. It does **not** require the FastAPI server to be running.
