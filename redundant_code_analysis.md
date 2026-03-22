# Codebase Review & Redundancy Analysis

## Overview

The KharchAI `Expense_tracker` project acts as an AI-powered expense tracking application. It consists of two main parts:
- **Backend (Python / FastAPI)** in the `server` directory, integrating with Supabase, Vertex AI, and Gmail (for receipt email syncing).
- **Frontend (Node / React / Vite)** in the `client` directory, responsible for the user interface, incorporating tools such as Tailwind CSS.

## Stale, Redundant, or Unused Code

After running both static analysis tools (`vulture` for Python and `depcheck` for Node.js) and manual reviews, here is the list of redundant or potentially unused code:

### 1. Frontend (Client)
Static dependency analysis revealed several installed packages that are entirely unused in the frontend code. This includes backend frameworks which should not be in a frontend package listing.
- **Unused Npm Dependencies**:
  - `express`: Not serving any purpose in a Vite React client application.
  - `dotenv`: Not used directly by the client code (Vite handles env variables automatically).
  - `date-fns`: Installed but not imported anywhere inside `src/`.
  - `tailwind-merge`: Installed but not utilized in any component classes.

### 2. Backend (Server)
Static analysis found potentially dead code in the following locations:
- **`settings.py`**:
  - `HOST` and `PORT` variables are defined but not used by the application directly (usually uvicorn handles this).
  - `SUPABASE_JWT_AUDIENCE` is defined but unused.
- **`core/schemas.py`**:
  - Vulture flagged multiple Pydantic fields (e.g., `full_name`, `avatar_url`, `plan_billing` in `UserOut`, `projections_7d`) as unused. While FastAPI relies on these for request/response validation dynamically, if they aren't accessed in the python code explicitly, they act as purely structural definitions. Some of these fields may be stale if the client no longer requests them.
- **`mcp_server.py`**:
  - The entire file contains functions corresponding to router endpoints (e.g., `list_transactions`, `get_dashboard`, `sync_emails`). This file acts as a standalone Model Context Protocol (MCP) server. It is completely isolated from the standard FastAPI application lifecycle and is not imported by `main.py`. Unless you are actively utilizing this project as an MCP server with Claude Desktop or similar tools, this entire 32KB file is redundant for the core web app's functionality.

### 3. FastAPI Routers (False Positives Note)
Vulture flagged nearly all router endpoint functions (e.g. `get_dashboard`, `create_transaction`) as unused. **This is a false positive.** In FastAPI, router functions are registered via decorators (e.g. `@router.get`) and are thus not called natively by name in your codebase, but they are fully utilized during HTTP requests. 

## Next Steps
If you wish to clean up the codebase, you could:
1. Run `npm uninstall express dotenv date-fns tailwind-merge` in the `client` directory.
2. Remove unused configuration variables from `server/settings.py`.
3. Evaluate if `mcp_server.py` is actively being used; if not, it can be deleted to reduce clutter.
4. Prune unused Pydantic fields in `schemas.py` if they are no longer required by the frontend API contracts.
