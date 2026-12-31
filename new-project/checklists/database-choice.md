# Database choice (DB)

Source: three Instagram database reels saved on 2026-12-30 ("Swiggy: 6 databases", "6 database types", "5 databases everyone should know"). They all teach one idea: every database is good at ONE job. The Swiggy mapping itself (Redis for OTP, Elasticsearch for search, MongoDB for menus, Postgres for payments, Cassandra for location, a vector database for suggestions) is a teaching simplification. No Swiggy source for it was found.

## The rule
- DB-01 (H) Start with ONE relational database (SQLite or D1 for small and serverless, Postgres for most apps, MySQL if the host requires it). The "5 databases" reel ends the same way: a new app uses one database.
- DB-02 (H) Money, orders, accounts and anything that must be all-or-nothing live in the relational database. Never in a cache or a document store.
- DB-03 (M) Add another database only for a measured problem, never because a big company has one. Write the measurement in `.claude/context/database.md`.

## When to add what
| Add | Only when | Try first |
|---|---|---|
| **Cache (Redis, KV, platform cache)** | Repeated reads are slow or the same expensive result is rebuilt often; or you need fast counters, rate limits, short-lived codes at scale | Database index; HTTP caching; the platform's own cache |
| **Search engine (Elasticsearch, Meilisearch, Typesense)** | Typo-tolerant search over hundreds of thousands of rows is slow or poor | Database full-text search; search inside the app for small lists |
| **Document store (MongoDB)** | The data really has no fixed shape and changes per record | A JSON column in the relational database |
| **Wide-column (Cassandra, DynamoDB)** | Millions of writes per hour, such as location pings or event streams, with simple lookups | A partitioned table; a queue |
| **Analytics store (ClickHouse, BigQuery)** | Reports over hundreds of millions of rows slow down the main database | A replica; summary tables |
| **Vector database** | "Similar to this" or meaning-based search | `pgvector` inside Postgres; the platform's vector index |
| **Files (S3, R2)** | Images, PDFs, video: any big file | Never put files in database rows |

## Audit questions
- DB-10 (M) Is every database in use justified by a written, measured reason?
- DB-11 (M) Is there one source of truth per fact? Copies (cache, search index) can be rebuilt from it.
- DB-12 (H) Are backups taken AND a restore tested? See OPS checklist.
- DB-13 (M) Are free-tier or plan limits written down (size, writes per day, connections, row limits) with the date they were checked?
- DB-14 (M) Do schema changes go through migrations that were tried on a copy first, with a backup before running?
- DB-15 (L) Are indexes present for every column used in a `WHERE` or `JOIN` on a large table?
