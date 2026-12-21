# Code0 VS Code Extension — Development Log

> Extension: [Code0 (`frigga.code0`)](https://marketplace.visualstudio.com/items?itemName=frigga.code0)
>
> **Integrity Note:** Only record activities actually executed inside VS Code using Code0. Do not fabricate prompts, responses, test results, or screenshots.

---

## Activity 1 — API Client & Session Handling Review

- **Status:** Pending (ready to run in VS Code)
- **Files to Inspect:**
  - `client/src/api/client.js`
  - `client/src/utils/format.js`
  - `client/src/context/AuthContext.jsx`
- **Problem Identified:** Verify that JWT attachment, proactive `exp` decoding, `FormData` multipart handling, request timeouts, network failure messages, and global `401` sign-out work reliably with zero silent errors or PII leakage in `localStorage`.
- **Suggested Prompt for Code0:**
  > "Review `client/src/api/client.js` and `client/src/context/AuthContext.jsx` for correctness and security. Specifically check: (1) FormData Content-Type handling, (2) race conditions or double-redirects on 401 responses, (3) AbortController timeout cleanup, and (4) client-side JWT expiry decoding edge cases. Suggest concrete improvements without adding external dependencies."
- **Code0's Suggested Solution:** _(Paste summary after running Code0)_
- **Files Affected:** _(List any edited files)_
- **Changes Accepted / Rejected (and Why):** _(Document your engineering decision)_
- **Independent Verification Performed:** _(e.g., tested expired token, backend offline, and image FormData upload)_
- **Testing Results:** _(Record actual observed results)_
- **Final Outcome:** _(Complete after verification)_
- **Screenshot Evidence:** _(Add image path inside `docs/screenshots/` once captured)_

---

## Activity 2 — _(Reserved for Stage 2: Quiz State & Backend Grading Review)_
- **Status:** Not started

## Activity 3 — _(Reserved for Stage 3: File Upload & Validation Review)_
- **Status:** Not started

## Activity 4 — _(Reserved for MongoDB Index & Query Review)_
- **Status:** Not started

## Activity 5 — _(Reserved for Real Bug Investigation / Refactoring)_
- **Status:** Not started
