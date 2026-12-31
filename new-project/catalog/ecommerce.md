# Options: E-commerce (a shop that sells products)

Use this to build the options menu in `/new-project` (Step 3c) and the redesign options in `/audit-project`. Show the options, mark one Recommended, and let the owner mix them.

## Feature menu
- **Must:** product pages, cart, checkout with payment, order record, order e-mail/SMS, refund and payment-error policy shown before paying, admin to add products and see orders.
- **Recommended:** search and filters, coupons, stock count, saved addresses, invoices, order tracking, reviews you moderate.
- **Optional:** wishlists, bundles and quantity discounts, referral rewards, abandoned-cart reminders, multi-language.
- **Later:** marketplace with many sellers, subscriptions, loyalty points, mobile app.

## Stack options
| Option | Good for | Watch out for | Repositories |
|---|---|---|---|
| **A. Ready shop software** (WooCommerce on WordPress; a hosted service such as Shopify) | Launch in days; owner edits products without a developer | Monthly fees or plugin upkeep; look is limited by themes; WordPress needs security updates | woocommerce/woocommerce |
| **B. Open-source headless commerce** + your own storefront | Custom flows, own your data, one backend for web and app | Needs a developer, a server and a Postgres-type database; read each licence (Medusa and Vendure show NOASSERTION) | medusajs/medusa, saleor/saleor, vendure-ecommerce/vendure (now vendurehq/vendure) |
| **C. Laravel shop** | PHP hosting is common and cheap; full admin included | Heavier to customise; PHP skills needed | bagisto/bagisto |
| **D. Small custom shop on serverless** (Workers/Pages + SQLite-type database + object storage + a payment provider) | A few products or digital downloads; very low running cost; you control everything | You own the payment code: `checklists/payments.md` is mandatory | honojs/hono, cloudflare/workers-sdk, drizzle-team/drizzle-orm |

## Data and integrations
- Relational database for products, orders, stock (see `checklists/database-choice.md`). Money as whole numbers in paise/cents. Files (images, PDFs) in object storage.
- Search engine only when the catalogue is large: meilisearch/meilisearch.
- Payments: razorpay/razorpay-node, stripe/stripe-node. Check that the provider supports your country and business type.
- Notifications: e-mail provider, SMS or WhatsApp provider (cost per message).

## Design directions
1. **Clean catalogue:** white space, large product photos, one accent colour (best for many products).
2. **Brand story:** big hero, fewer products, editorial text (best for a few hero products).
3. **Dense utility:** compact grid, filters first (best for large catalogues and repeat buyers).

## Pitfalls
Overselling stock (use a transaction or a row lock); prices as floats; trusting the amount from the browser; no refund policy shown; tax and invoice rules (ask an accountant); slow product images; no backup of orders.

## Checklists that apply
security, payments, database-choice, ui-design, seo-sharing, production-readiness

## Extra questions to ask for this type
- What do you sell (physical, digital, services)? How many products? Who ships?
- Which payment methods must work (UPI, cards, cash on delivery)?
- Do you need tax invoices?
- Who will add products every week, and how technical are they?

Verified repositories for the names above: see `REPOS.md` (re-run `verify_repos.py` before relying on stars or dates). Hosting plans, prices and free-tier limits change: read the provider's page on the day you decide.
