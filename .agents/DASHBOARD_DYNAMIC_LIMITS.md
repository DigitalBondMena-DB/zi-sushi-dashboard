# Zi Sushi — Dashboard Dynamic Combo Limits Guide

> **Branch:** `feat/dynamic-combo-limits`  
> **Auth:** All endpoints below are inside the dashboard protected route group (`Authorization: Bearer {{dashboard_token}}`).  
> **No new migration required:** uses existing `offers` columns (`combo_id`, `category_id`, `product_id`, `limit_count`, `limit_group`, `is_excluded`).

---

## 1. Combos CRUD Page

Fields:
- `en_name` (string, required) — الاسم بالإنجليزي
- `ar_name` (string, required) — الاسم بالعربي
- `pieces` (int, required, min 1) — عدد القطع
- `prices` (number, required, min 0) — السعر
- `status` (0 | 1, optional on create, default `1`)
- `type` (`half_mirror` | `free_choice`, optional on create, default `free_choice`)
- `sort_order` (int, optional, default `0`)
- `limit_object` (**now optional** on `combo_store`)

Endpoints:
- `GET /api/combo_index?limit=10`
- `GET /api/combo_data/{id}`
- `POST /api/combo_store`
- `POST /api/combo_update/{id}`
- `POST /api/combo_destroy/{id}`
- `POST /api/combo_enable/{id}`

Each combo row in the table has a **`Limits`** button that opens a dropdown with 3 options:
1. **Category Limit** → `/combos/{id}/category-limits`
2. **Item Limit** → `/combos/{id}/item-limits`
3. **Group Limit** → `/combos/{id}/group-limits`

---

## 2. Category Limits Page

### Behavior
- Table shows **ALL categories** with:
  - Name (`en_name` / `ar_name`)
  - Toggle Status (`limit_enabled`)
  - Number input (`limit_count`)
- **Toggle OFF (`limit_enabled = false`):**
  - Disable the number input.
  - Meaning: **Unlimited** (no row in `offers`).
- **Toggle ON (`limit_enabled = true`):**
  - Enable the number input with **default value `0`**.
  - `0` = **Excluded (0 pieces allowed)** (`is_excluded = true`).
  - `N >= 1` = **Limited to `N` pieces** (`is_excluded = false`).
- **Grouped categories (`is_grouped: true`, `read_only: true`):**
  - Show a badge with `limit_group` (e.g. `nigiri_group`).
  - Render toggle & number as **read-only**; edit them from the **Group Limits** page only.
- Supports `search`, `filter`, `sort_by`, `sort_dir`, **`page`**, **`per_page`** (returns `pagination: { current_page, per_page, total, last_page }`), and optional `apply_to_type: "half_mirror"` on Save.

### `GET /api/combos/{id}/category-limits`
Query params (all optional):
- `search`: search by EN/AR name or category ID
- `filter`: `all` | `enabled` | `unlimited` | `excluded` | `limited` | `grouped`
- `sort_by`: `category_id` | `en_name` | `ar_name` | `limit_count` | `category_state` | `limit_enabled`
- `sort_dir`: `asc` | `desc`

Response row example:
```json
{
  "offer_id": 1215,
  "category_id": 24,
  "en_name": "Nigiri",
  "ar_name": "نيجيري",
  "category_state": 1,
  "limit_enabled": true,
  "limit_count": 1,
  "is_excluded": false,
  "limit_group": "nigiri_group",
  "is_grouped": true,
  "read_only": true
}
```

### `POST /api/combos/{id}/category-limits/sync`
```json
{
  "apply_to_type": null,
  "limits": [
    { "category_id": 1, "limit_enabled": true, "limit_count": 0 },
    { "category_id": 7, "limit_enabled": false, "limit_count": null },
    { "category_id": 8, "limit_enabled": true, "limit_count": 6 }
  ]
}
```
> Grouped categories are automatically preserved (ignored by this endpoint) so there is never a conflict with Group Limits.

---

## 3. Item Limits Page

Same toggle/number UX as Category Limits, on individual products (`product_id != null`, `category_id = null`):
- Toggle OFF → no per-item override.
- Toggle ON + `0` (default) → item excluded from combo.
- Toggle ON + `N >= 1` → item limited to `N` pieces (combined with category/group limit if stricter).

### `GET /api/combos/{id}/item-limits`
Query params (all optional):
- `search`, `category_id`, `filter` (`all` | `enabled` | `unlimited` | `excluded` | `limited`), `sort_by` (`product_id` | `en_food_name` | `ar_food_name` | `category_en_name` | `limit_count` | `limit_enabled`), `sort_dir` (`asc` | `desc`), **`page`**, **`per_page`**.
- Each item row includes **`pieces`** (array of available piece counts from `product_piece_prices`).

### `POST /api/combos/{id}/item-limits` *(Popup: Add new items)*
Applies `limit_count` **individually to EACH selected product** in `product_ids`:
```json
{
  "apply_to_type": null,
  "product_ids": [498, 501],
  "limit_count": 2
}
```

### `POST /api/combos/{id}/item-limits/sync`
```json
{
  "apply_to_type": null,
  "limits": [
    { "product_id": 498, "limit_enabled": true, "limit_count": 2 },
    { "product_id": 501, "limit_enabled": false, "limit_count": null }
  ]
}
```

---

## 4. Group Limits Page

Manage shared category groups (e.g. `nigiri_group` = `1` piece shared between `Nigiri` and `Fried Nigiri`).

### `GET /api/combos/{id}/group-limits`
Query params (all optional): `search`, `filter` (`all` | `active` | `inactive`), `sort_by` (default `latest_id` **desc = newest first**), `sort_dir`, **`page`**, **`per_page`**.
Also returns `available_categories` (categories not yet assigned to any group, enforcing the 1:many rule).

Response:
```json
{
  "combo": { "id": 27, "en_name": "Half Mirror 15+8 Free Pieces", "pieces": 23 },
  "groups": [
    {
      "latest_id": 1220,
      "limit_group": "nigiri_group",
      "limit_count": 1,
      "status": true,
      "category_ids": [23, 24],
      "categories": [
        { "category_id": 23, "en_name": "Fried Nigiri", "ar_name": "نيجيري مقلى" },
        { "category_id": 24, "en_name": "Nigiri", "ar_name": "نيجيري" }
      ]
    }
  ],
  "available_categories": [],
  "total": 1,
  "pagination": null
}
```

### `POST /api/combos/{id}/group-limits` *(Popup: Add new group)*
- Auto-generates `limit_group` (`Group 1`, `Group 2`, ...) when omitted.
- **`limit_count` MUST be `>= 1` (cannot be `0`).**
- Rejects any category already assigned to another group (`422`).
```json
{
  "apply_to_type": "half_mirror",
  "limit_count": 1,
  "category_ids": [23, 24]
}
```

### `POST /api/combos/{id}/group-limits/sync`
```json
{
  "apply_to_type": "half_mirror",
  "groups": [
    {
      "limit_group": "nigiri_group",
      "limit_count": 1,
      "category_ids": [23, 24]
    }
  ]
}
```
Validation: a single `category_id` cannot belong to two different groups (`422`).
