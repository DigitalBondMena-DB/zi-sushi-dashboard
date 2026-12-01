# Zi Exclusive — Angular

Dashboard contract for **Zi Exclusive**. The API calculates the discount. The dashboard creates offers, the banner, and the two toggles.

- OpenAPI page: http://localhost/docs/zi-exclusive-angular-openapi.html
- OpenAPI file: `zi-exclusive-angular.openapi.json`
- Base URL: `https://zisushi.com/ziApiDev/api`
- Dashboard requests use `Authorization: Bearer <dashboard-token>`
- Create and update are `POST`, not `PUT`
- Send times as `HH:mm`. `12:00:00` returns 422. Stored times come back as `HH:mm:ss`

The App Table campaign is seeded at 20% and is inactive. Turn on the master toggle, then activate the offer. Do not enable it until Hamed says so.

## Schedule

An offer has one mode. The end time must be after the start time, and the window cannot cross midnight. The timezone is Africa/Cairo. The end minute is inclusive, so `00:00` to `23:59` covers the whole day.

| Mode | Fields | Rule |
| --- | --- | --- |
| `weekdays` | `days` | 0 is Sunday through 6 Saturday |
| `date` | `start_date` | One day, `Y-m-d` |
| `range` | `start_date` and `end_date` | Inclusive. End date is on or after the start date |
| `month_day` | `day_of_month` | 1 to 31. A shorter month skips that month |

If `is_active` is omitted it is stored as `true`. If `apply_tax` is omitted it is stored as `true`. `apply_service` and `include_half_mirror` are stored as `false`.

Send at least one category, or set `include_half_mirror` to `true`. An excluded product must belong to a selected category. Without a category filter, product lists still exclude category 25. `category_id=25` returns the boxes so the dashboard can exclude them.

## GET /zi-exclusive/offers

List offers and both toggles. No body.

```json
{
  "success": true,
  "is_enabled": false,
  "banner_enabled": false,
  "offers": [
    {
      "id": 1,
      "title_en": "App Table",
      "title_ar": "ترابيزة التطبيق",
      "discount_percentage": 20,
      "schedule_type": "weekdays",
      "days": [0, 1, 2, 3, 4, 5, 6],
      "day_of_month": null,
      "start_date": null,
      "end_date": null,
      "start_time": "00:00:00",
      "end_time": "23:59:00",
      "is_active": false,
      "apply_tax": true,
      "apply_service": false,
      "include_half_mirror": false,
      "categories": [
        { "category_id": 12, "en_name": "Salad", "ar_name": "سلطة" }
      ],
      "excluded_products": []
    }
  ]
}
```

## GET /zi-exclusive/offers/{id}

Offer details before edit. No body. Unknown id:

```json
{ "success": false, "message": "Zi Exclusive offer not found" }
```

## POST /zi-exclusive/offers

Create an offer. The update endpoint takes the same body.

Weekdays:

```json
{
  "title_en": "Sunday and Thursday",
  "title_ar": "الأحد والخميس",
  "discount_percentage": 20,
  "schedule_type": "weekdays",
  "days": [0, 4],
  "start_time": "12:00",
  "end_time": "16:00",
  "is_active": true,
  "apply_tax": true,
  "apply_service": false,
  "include_half_mirror": false,
  "category_ids": [12, 18],
  "excluded_product_ids": [440]
}
```

Single date:

```json
{
  "title_en": "One day",
  "title_ar": "يوم واحد",
  "discount_percentage": 15,
  "schedule_type": "date",
  "start_date": "2026-12-20",
  "start_time": "00:00",
  "end_time": "23:59",
  "is_active": true,
  "apply_tax": true,
  "apply_service": false,
  "include_half_mirror": false,
  "category_ids": [12]
}
```

Date range:

```json
{
  "title_en": "Holiday range",
  "title_ar": "فترة الأجازة",
  "discount_percentage": 10,
  "schedule_type": "range",
  "start_date": "2026-12-20",
  "end_date": "2026-12-27",
  "start_time": "10:00",
  "end_time": "22:00",
  "is_active": true,
  "apply_tax": true,
  "apply_service": false,
  "include_half_mirror": false,
  "category_ids": [18]
}
```

Day of every month:

```json
{
  "title_en": "The 20th",
  "title_ar": "يوم ٢٠",
  "discount_percentage": 20,
  "schedule_type": "month_day",
  "day_of_month": 20,
  "start_time": "00:00",
  "end_time": "23:59",
  "is_active": true,
  "apply_tax": true,
  "apply_service": false,
  "include_half_mirror": false,
  "category_ids": [12, 18]
}
```

Response:

```json
{
  "success": true,
  "message": "Zi Exclusive offer created",
  "offer": {
    "id": 2,
    "title_en": "Sunday and Thursday",
    "title_ar": "الأحد والخميس",
    "discount_percentage": 20,
    "schedule_type": "weekdays",
    "days": [0, 4],
    "day_of_month": null,
    "start_date": null,
    "end_date": null,
    "start_time": "12:00:00",
    "end_time": "16:00:00",
    "is_active": true,
    "apply_tax": true,
    "apply_service": false,
    "include_half_mirror": false,
    "categories": [
      { "category_id": 12, "en_name": "Salad", "ar_name": "سلطة" }
    ],
    "excluded_products": [
      { "product_id": 440, "en_food_name": "Sample", "ar_food_name": "مثال", "category_id": 12 }
    ]
  }
}
```

## POST /zi-exclusive/offers/update/{id}

Full replace. Send the same body as create. Categories and excluded products are replaced, not merged.

## POST /zi-exclusive/offers/toggle/{id}

No body. Each call flips `is_active`.

```json
{
  "success": true,
  "message": "Zi Exclusive offer status toggled",
  "is_active": true,
  "offer": { "id": 1, "is_active": true }
}
```

## POST /zi-exclusive/offers/destroy/{id}

No body.

```json
{ "success": true, "message": "Zi Exclusive offer deleted" }
```

## GET /zi-exclusive/banner

No body. The banner payload is returned even when its toggle is off.

```json
{
  "success": true,
  "is_enabled": false,
  "banner_enabled": false,
  "banner": {
    "image": null,
    "title_en": "App Table",
    "title_ar": "ترابيزة التطبيق",
    "text_en": "20% off selected categories, only on the app.",
    "text_ar": "خصم ٢٠٪ على أقسام مختارة، حصري على التطبيق."
  }
}
```

## POST /zi-exclusive/banner

`multipart/form-data`. Send only the fields that change. `image` is optional: jpeg, png, jpg, gif, svg, or webp, max 2048 KB.

```text
title_en=App Table
title_ar=ترابيزة التطبيق
text_en=20% off selected categories, only on the app.
text_ar=خصم ٢٠٪ على أقسام مختارة، حصري على التطبيق.
banner_enabled=1
image=@banner.jpg
```

```json
{
  "success": true,
  "message": "Zi Exclusive banner updated",
  "is_enabled": false,
  "banner_enabled": true,
  "banner": {
    "image": "https://zisushi.com/ziApiDev/products/banner.jpg",
    "title_en": "App Table",
    "title_ar": "ترابيزة التطبيق",
    "text_en": "20% off selected categories, only on the app.",
    "text_ar": "خصم ٢٠٪ على أقسام مختارة، حصري على التطبيق."
  }
}
```

## POST /zi-exclusive/toggle

No body. Flips the whole discount system and does not change the banner toggle.

```json
{
  "success": true,
  "message": "Zi Exclusive status toggled",
  "is_enabled": true
}
```

## POST /zi-exclusive/banner/toggle

No body. Flips the banner on its own. When the banner is off, `banner` in the response is `null`.

## Form lists

Public requests. No token and no body.

- `GET /getcategory` returns `{ "categories": [...] }`. The form needs `id`, `en_name`, and `ar_name`.
- `GET /product_index?category_id=12&limit=100`
- `GET /getallproducts?category_ids=12,25`

## 422 responses

```json
{ "success": false, "errors": { "end_time": ["The end time must be a date after start time."] } }
```

```json
{ "success": false, "message": "Select at least one category or include Half Mirror" }
```

```json
{ "success": false, "message": "Unknown category ids", "category_ids": [999] }
```

```json
{
  "success": false,
  "message": "Excluded products must belong to a selected category",
  "product_ids": [440]
}
```

## What the dashboard does not do

- It does not calculate the price after the discount.
- It does not change hot box, limited-time, or happy hour offers.
- If two offers cover the same product, the higher percentage wins. A tie goes to the most recently updated offer.
