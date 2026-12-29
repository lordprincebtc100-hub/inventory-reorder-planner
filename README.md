# Inventory Reorder Planner

[Open calculator](https://inventory-reorder-planner.humaneadage4096.chatgpt.site)

**Scenario** · Every delivery takes two extra days. The comparison keeps all other inputs fixed. Save plan downloads the current inputs and labels as unencrypted JSON. Open saved plan validates the file and recalculates results. Existing v1 plans reopen with both optional inbound fields blank; v2 saves include the inbound fields. Pinned comparisons are temporary.

Estimate how many units to reorder for each product and spot items that may sell out before the next delivery.

The planner estimates demand through delivery, the next review period and your safety buffer. It subtracts stock on hand and one optional confirmed receipt per item while checking delivery before intervening stock exhaustion; the order rounds up to whole units. The +2-day stress scenario delays both the planned order and the confirmed receipt.

## Stock at the delivery boundary

At two units per day with five days until delivery, ten units cover the lead time exactly. Nine units trigger an early shortage warning.

[Calculation](site/engine.js) · [Regression test](tests/engine.test.js) · [Related work: Supplier Bid Comparison](https://github.com/lordprincebtc100-hub/supplier-bid-comparison) · [Portfolio](https://github.com/lordprincebtc100-hub/data-analysis-portfolio)

## How to use it

Intended users are retail buyers and store managers. Enter the days until the next order review and a safety buffer in days. For each product enter usable stock, typical daily sales and supplier delivery time. If an order is already on the way, enter its confirmed inbound units and expected arrival days. Leave both blank if there is no receipt. The model checks one existing receipt per item and does not place orders or predict actual demand.

**Features** — Estimate whole-unit quantities and flag stock likely to run out before replenishment. Users can add, remove and edit rows, calculate, clear, load a worked example and print the result.

**Outside v1** — Purchase orders, warehouse transfers and automatic demand forecasting. No account, cloud sync or third-party integration.

## Worked example

Open the app and select **Try example**. These are fictional inputs for checking the calculation. At five units per day the first item needs 60 units for twelve days. With 40 on hand, order 20. The third item may run out before delivery.

The example passes when the headline reads **2**, all rows appear in the breakdown and editing any input hides the previous result. No adoption or impact figures have been assumed.

### Compare two options

Select **Pin for comparison** after calculating. Edit an amount or time, then calculate again. The pinned copy includes the original inputs and results. Print both together or remove the pinned copy. Clear and Try example replace both plans after confirmation. Reloading may discard the session. Check your print preview for clipped fields before sharing.

## Architecture and actual data model

```mermaid
flowchart LR
    User --> Form
    Form --> Validation
    Validation --> Engine
    Engine --> Report
    Report --> Print[Browser print dialog]
    Validation --> Errors[Correct invalid fields]
```

The HTTPS host serves static files only. The DOM holds one editable plan plus an optional read-only comparison with the fields below and 1–50 rows. Each row has an optional 45-character label and the numeric fields listed below. Position determines display order. These are the implemented local form fields. There are no database tables, persistent collections or external schemas.

| Plan field | Input |
|---|---|
| Review cycle (days) | 1.0 to 365.0, up to 0 decimal places |
| Buffer (days) | 0.0 to 365.0, up to 0 decimal places |

| Row field | Input |
|---|---|
| Units on hand | 0.0 to 10000000.0, up to 0 decimal places |
| Units sold per day | 0.0 to 100000.0, up to 2 decimal places |
| Delivery days | 0.0 to 365.0, up to 0 decimal places |
| Confirmed inbound units (optional) | 0 to 10000000, whole units |
| Inbound arrival days (optional) | 0 to 365, whole days; required for positive inbound units |

`site/engine.js` parses decimal text to scaled integers, validates ranges and calculates the report. `site/app.js` reads the form and renders text safely. A recalculation visits each row a bounded number of times. Runtime and report space grow linearly with the row count.

**Trust boundary** — No login or backend. Anyone with access to the tab can read the plan. No app storage, analytics or submission endpoints. The host may log page requests. Browser history restoration and print files are outside the app’s control. Use a private device, avoid identifiers and protect printouts.

## Failure handling

Demand is assumed constant and unmet demand is modeled as backlogged. Zero demand requires no order. Targets round upward. An existing receipt after the horizon does not reduce the reorder. A receipt after the planned order arrival can reduce the final gap, but not the amount needed before that later receipt. A receipt after stock exhaustion cannot remove the earlier shortage warning; the report estimates the timing and units short before the planned delivery. Verify actual dates, demand and expediting options. Review minimum supplier pack sizes separately. Missing fields, negatives, unsupported precision and out-of-range inputs block calculation. Use a decimal point without grouping separators. Row labels may repeat and each entry counts separately. Removing the last row leaves a blank row. Replacing an edited plan asks for confirmation.

No runtime API calls means no API quota or retry loop. If a static asset fails, restore connectivity and reload before entering data. For host HTTP 429 responses, respect Retry-After and avoid repeated refreshes. A failed print can be retried while the plan is open. Unsaved work can be lost on navigation.

## Phased build and verification

| Phase | Acceptance check |
|---|---|
| Setup | Serve site locally. The form opens on a phone and desktop without credentials. |
| Vertical slice | Run the worked example above, check every row and print preview. |
| Edge cases | Run npm test, clear a required field and check for an error. Cancel a reset and verify the entries remain. |
| Deployment | Publish only site over HTTPS. Repeat the example from the public URL, check the console and confirm the report prints. Roll back by redeploying the previous known good site folder. |

## Run and deploy

Use Node 22+ for tests and Python 3 for local hosting. There are no runtime dependencies.

```sh
npm test
python3 -m http.server 8080 --bind 127.0.0.1 --directory site
```

Open http://127.0.0.1:8080. For GitHub Pages select GitHub Actions under Settings → Pages, then run **Test and publish** manually from main. Pushes run tests only.

## Release and privacy

Verify current demand, deliveries in transit and supplier constraints before ordering. See the [deployment, data handling and recovery checklist](RELEASE.md).
