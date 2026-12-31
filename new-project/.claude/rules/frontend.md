# Frontend Rules — [[PROJECT_NAME]]
# Framework: [[Next.js / React / Vue / etc.]]
# Language: [[TypeScript / JavaScript]]

## Component Architecture

### File Naming
- Components: `PascalCase.tsx` (e.g., `ProductCard.tsx`)
- Hooks: `use` prefix + camelCase (e.g., `useProductList.ts`)
- Utilities: `camelCase.ts` (e.g., `formatPrice.ts`)
- Pages (Next.js App Router): `page.tsx` inside named folder

### Folder Structure
```
[[Describe your frontend folder structure. Example:]]
app/
├── (auth)/          # Auth group routes
├── dashboard/       # Protected routes
│   └── page.tsx
├── components/
│   ├── ui/          # Generic reusable (Button, Input, Modal)
│   └── [[domain]]/  # Domain-specific (ProductCard, OrderRow)
├── hooks/           # Custom React hooks
├── lib/             # Utilities, API client, formatters
└── types/           # TypeScript type definitions
```

### Component Size
- Max ~150 lines per component. If longer: extract sub-components.
- One visual responsibility per component.
- Props interface defined above component, exported if reused.

## State Management
- Server state (API data): [[e.g., React Query / SWR / tRPC]]
- Client UI state: [[e.g., useState / Zustand / Jotai]]
- Form state: [[e.g., React Hook Form / Formik]]
- Global auth state: [[e.g., Context / Next-Auth session]]

## TypeScript Rules
- `strict: true` in tsconfig — no exceptions
- Never use `any` — use `unknown` + type guard, or define proper type
- All API response shapes typed — define in `types/` folder
- Enum values: use `const` enum or string union, not numeric enum

## API Calls
```typescript
// Pattern: dedicated hook per resource
const { data, error, isLoading } = useProducts();

// lib/api.ts: centralized fetch with auth + error handling
async function apiFetch<T>(path: string, options?: RequestInit): Promise<T>
```
- Never call `fetch` directly in components — always through typed hooks/API client
- Handle loading + error states in every data-fetching component
- Optimistic updates for user actions (add/delete/update)

## Styling
- System: [[Tailwind CSS / CSS Modules / styled-components]]
- No inline styles except for truly dynamic values (e.g., progress bar width)
- Color/spacing/typography: use design tokens only — no hardcoded hex/px
- Responsive: mobile-first (`sm:` → `md:` → `lg:`)

## Performance Rules
- `useMemo` / `useCallback`: only when profiler shows re-render issue — not preemptively
- Images: always use `next/image` (or framework equivalent) — never `<img>`
- Dynamic imports: for heavy components not needed on initial load
- Lists > 50 items: use virtual scrolling

## Accessibility (a11y)
- Interactive elements: always have accessible label (aria-label or visible text)
- Color alone never conveys meaning — pair with icon or text
- Focus visible on all keyboard-navigable elements
- Form inputs: always paired with `<label>`

## Error Handling in UI
```typescript
// Pattern: error boundary at page level, inline errors at component level
// Never: white screen of death
// Always: meaningful error message + retry action
```

---

*Update this file when: framework major version change, new patterns adopted, team decisions.*
