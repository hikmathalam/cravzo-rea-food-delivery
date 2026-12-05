# Edge cases

| ID | Situation | Required behavior |
| --- | --- | --- |
| E-01 | Unknown zone or unavailable restaurant | Reject the zone change or menu request. Preserve session and cart state. |
| E-02 | Empty, unmatched or long search | Empty means browse; unmatched displays an empty state; over 80 characters returns input validation. |
| E-03 | An unavailable item, fractional quantity or quantity above 9 | Reject the mutation. Permit removal of an unavailable cart line. |
| E-04 | Switch kitchen or zone while cart contains items | Require confirmation before clearing lines. Recheck the revision when confirmed. |
| E-05 | Stale cart revision from a second tab | Return current session state. Preserve confirmed changes and require a deliberate retry. |
| E-06 | Price or availability changes before checkout | Refresh the quote and require re-review, or point the shopper to the unavailable cart item. No order is created. |
| E-07 | Empty basket, malformed address, or simulated decline | Show an actionable error. Preserve cart on decline. |
| E-08 | Duplicate checkout or retry after a lost response | Replay the committed order for the same key and body. Reject a changed body for the same key. |
| E-09 | Another session guesses an order ID | Return 404. Omit it from the other session's history. |
| E-10 | Delivery finishes while the page is closed, or a poll fails | Recover current status from the saved timestamp on reopen. Retain the last good view on request failure and offer retry. |
| E-11 | A process restarts | Keep active zone, basket, completed checkout identity and order history in SQLite. |
