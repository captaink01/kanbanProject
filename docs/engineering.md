# Learn Daymark by tracing one card

Start the [WSL sandbox](../README.md#run-locally-in-wsl-or-linux), sign up locally and create a project. Use the browser Network tab and VS Code together. The local demo is useful for UI practice. A signed-in sandbox account lets you see the SQL-backed requests.

## 1. Why could a drag look right until reload?

The [previous task controller](https://github.com/captaink01/kanbanProject/blob/f0d0c1f/controllers/taskController.js) deleted a row without closing the gap. React uses zero-based array indexes. PostgreSQL was left with different numbers.

| Step | Stored positions after the fix | What you see |
| --- | --- | --- |
| Create A, B, C, D | A0 B1 C2 D3 | A B C D |
| Delete A | B0 C1 D2 | B C D |
| Move D to index 1 | B0 D1 C2 | B D C |

Before the fix, deleting A left B1 C2 D3. Inserting D at 1 could push B out of the first spot. The UI initially looked correct because it held its own copy. Refreshing showed the database order.

**Try it.** Repeat those steps and reload. Find the matching test in [api.test.js](../test/api.test.js). The test reads the board again through HTTP, so a visually correct drag alone cannot make it pass.

**Interview practice.** Explain the invariant in one sentence. “For a list with n cards, positions must be unique and run from zero to n minus one.” The [migration](../db/migrations/001_board.sql) repairs existing gaps and ties. A unique constraint prevents collisions. The delete and move code closes gaps.

## 2. What happens when two moves overlap?

The original move issued BEGIN and subsequent queries through a connection pool. A pool may give each query a different connection. A PostgreSQL transaction belongs to one connection.

Follow [transaction.js](../db/transaction.js) and [board.js](../services/board.js). The API checks out one client, begins a transaction and locks the owner's project row before reading positions. It closes the old gap, makes room in the destination and writes the moved card. The database checks uniqueness at commit because neighboring cards may briefly share a position mid-update. A failure rolls all steps back. The client always returns to the pool.

**Try it.** Run `npm test`. Read the tests for parallel moves and rollback. Predict the order if a failure happens halfway through moving a card.

**Interview practice.** Why lock one project? “Cross-column moves affect two lists. A project lock gives both a common ordering rule while unrelated boards can still change.” The trade-off is serialized writes on a busy board. It does not resolve conflicting edits from stale tabs.

## 3. How does a card get from React to SQL?

The [old board](https://github.com/captaink01/kanbanProject/blob/f0d0c1f/frontend/src/pages/Board.jsx) fetched the project, lists and then tasks per list. Four columns meant six board requests. This is a form of the N+1 query problem.

Now [Board.jsx](../frontend/src/pages/Board.jsx) calls [the API adapter](../frontend/src/api/boards.js) and one ordered query loads the board. A move updates the UI immediately using [apply](../frontend/src/board.js), sends a PATCH and fetches the saved board. An unconfirmed write displays a reload action because a response can be lost after the database commits.

**Try it.** In Network, filter by `/board` and move a task. Look at the PATCH payload. The path identifies the source list and task. The body identifies the destination and zero-based position. Simulate offline mode on a sandbox account, attempt another move, reconnect and reload.

**Interview practice.** Explain why the second read costs bandwidth but gives the UI server-generated IDs and authoritative order. Account restoration and project navigation have separate requests.

## 4. Who can edit the board?

Authentication answers who is making a request. Authorization checks whether that person owns the resource. The [token middleware](../middleware/authenticate.js) verifies a 15-minute access token. The [board service](../services/board.js) checks ownership in SQL and confines the destination list to the same project. [Zod schemas](../middleware/input.js) reject invalid IDs, impossible dates, empty titles and unexpected fields. SQL parameters keep user values separate from query text.

The earlier browser session depended on an in-memory access token. Reload clears memory. [Axios](../frontend/src/api/axios.js) now requests a replacement using a same-site HttpOnly cookie. [The server](../controllers/authController.js) atomically consumes the stored digest and issues a fresh cookie. Simultaneous requests in one tab share one refresh operation. The local session flag only signals that the browser should attempt restoration.

**Try it.** Reload after signing in, inspect the refresh request and sign out. Read the tests that use a second account and race two refresh requests. Only one refresh succeeds. Logout revokes the refresh session. An already issued access token can remain valid until expiry.

**Interview practice.** Describe why an unpredictable UUID is insufficient access control. Explain what HttpOnly protects and why scripts running on the page could still issue requests.

## 5. Why separate guest boards and themes?

A shared demo login allowed visitors to change the same data. [App.jsx](../frontend/src/App.jsx) now seeds a workspace for each browser. A guest reset restores just the examples. Account boards live in PostgreSQL. Browser storage can be cleared or disabled, so use an account for persistent projects.

[The initial HTML](../frontend/index.html) picks a saved theme or the system preference before React loads. [The switch](../frontend/src/components/Controls.jsx) changes a data attribute. [CSS variables](../frontend/src/index.css) update all components together. Completion comes from a column flag, so renaming Done to Shipped preserves progress. Filters disable dragging because the visible position may differ from the saved position.

**Try it.** Change themes and refresh. Rename Done, move a card and check progress. Filter to High and use the card's move button. Explain why a full destination picker still works.

## 6. How do I know a change is safe to merge?

Continuous integration (CI) means that GitHub starts a clean machine and runs a repeatable set of checks for each proposed change. Open the [workflow](../.github/workflows/checks.yml) beside the Actions tab. A commit SHA identifies the exact Git snapshot tested.

| Evidence | What it can catch |
| --- | --- |
| [Board tests](../frontend/test/board.test.js) | Incorrect counts, filtering and ordering |
| [Component tests](../frontend/test/components.test.jsx) | Form validation or theme regressions |
| [API and PostgreSQL tests](../test/api.test.js) | Permission errors, failed migrations, concurrency and rollback problems |
| [Playwright tests](../frontend/e2e/workspace.spec.js) | Broken signup, reload, task editing, mobile controls or keyboard drag in Chromium |

**Practice workflow.** In WSL, start a branch with `git switch -c practice/filter`. Add a test for an undated task, predict the result and run `npm test --prefix frontend`. Read the failure if your prediction was wrong. Inspect `git diff`, commit the related change and open a pull request. Review the green checks against the latest SHA before merging. CI cannot verify hosting secrets or every real phone.

**Interview practice.** Be clear about where AI helped. Walk through one failing scenario, explain the fix in your own words and show the test that would fail if you reversed it. Practice drawing the request path from the move button to the database without looking at the code.
