# Payments checklist (PAY)

Written from a real shop that takes live payments. Applies to Razorpay, Stripe and similar.

- PAY-01 (H) The price is computed on the server from your own price list. The browser only says WHICH item. Verify: send a request with a different amount: ignored.
- PAY-02 (H) A purchase is granted only after the provider's signature is verified (checkout confirmation) or the provider itself says it was captured. A "paid" flag from the browser is never trusted.
- PAY-03 (H) Webhooks verify the signature against the RAW request body, and answer 400 when it is wrong or missing.
- PAY-04 (H) One order gives exactly one grant, one coupon use and one referral reward, however many times it is confirmed. The confirmation, the status check and the webhook can all arrive. Verify: confirm the same order twice: the grant date does not move and nothing is rewarded twice.
- PAY-05 (H) An old confirmation replayed later does nothing (the order is already marked paid).
- PAY-06 (M) Access that expires is renewed by a NEW payment: paying again after expiry starts a new period.
- PAY-07 (M) Every call to the provider has a timeout (about 8 seconds). A timeout shows a plain message and records nothing as paid.
- PAY-08 (M) A "did my payment go through?" check exists, for when the person closes the page after paying. It asks the provider directly and matches the amount.
- PAY-09 (H) Amounts are whole numbers in the smallest unit (paise, cents), never floats.
- PAY-10 (M) A promo code is counted only after payment. Two open orders cannot use one single-use code. A 100% discount grants directly with no provider call.
- PAY-11 (H) Test keys in development, live keys only in production. Live keys are refused in tests, and test shortcuts (a "free unlock") are refused when live keys exist.
- PAY-12 (H) The refund and payment-error policy is shown BEFORE paying (cart, checkout and a policy page). State what is not refunded and what is always fixed (charged twice, charged without delivery, wrong amount).
- PAY-13 (M) Card and UPI details never touch your server or logs. Payment IDs may be stored. Logs hold order id, user id, item and result only.
- PAY-14 (M) A smoke test runs the whole money path with fake order rows signed with the real secret, then deletes them. It runs after every deploy.
- PAY-15 (L) Reconciliation: once a week compare the provider's captured payments with your grants.
