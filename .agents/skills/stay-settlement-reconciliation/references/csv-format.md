# Input and report format

## Inputs

| File | Default columns | Amount to supply |
| --- | --- | --- |
| Reservations | `booking_id,expected_amount,currency` | Expected net payout per booking |
| Settlements | `booking_id,settled_amount,currency` | Actual net payout per booking |

Use the original `.xlsx` file or a comma-separated UTF-8 `.csv`. Both files need the same booking ID namespace, reporting scope and payout basis. Excel support uses `openpyxl` 3.1 with Python 3.9+. There are no server or API dependencies. CSV-only runs can use Python's standard library. Excel formulas are read from saved values in the workbook. Open and save a workbook in Excel if a required formula has no cached value.

## Column review

`--inspect` identifies visible worksheets, looks for recognizable headers among the first 20 rows, and profiles up to 12 following records. It selects unambiguous known Korean and English headers. Generic headers such as `Amount` and `결제금액`, competing headers such as two plausible payout columns, and sample shapes without clear labels require confirmation. Sample counts describe compatible values, not a guarantee of what a column means. The inspection reports the shared booking ID count after complete column selection and holds an all-unmatched run for confirmation when both inputs contain bookings.

To confirm a choice, pass `--reservation-id-column`, `--reservation-amount-column`, `--reservation-currency-column`, and the corresponding `--settlement-…-column` options. Use `--reservation-sheet` and `--reservation-header-row` or their settlement counterparts to select a table. If the entire file uses a confirmed currency but has no currency column, use `--reservation-currency` or `--settlement-currency`. Use `--allow-no-overlap` only after confirming two nonempty inputs can legitimately share no IDs. An unresolved `--output` run returns exit code 3 with the inspection response and creates no report.

Booking IDs are case-sensitive. Surrounding whitespace is trimmed and leading zeros are preserved for text IDs and Excel numeric cells with simple zero-padding formats. Currency codes use three letters such as `USD`, `EUR` or `KRW`. Supply native Excel numbers or decimal text with up to 18 digits before the point and up to six after it. Negative and zero amounts are allowed. Text amounts need a decimal point and plain digits without symbols or grouping separators. Native Excel formatting, such as a currency symbol on a numeric cell, is supported.

## Results

The first tab shows the total bookings checked, how many matched, and which bookings need review. Counts are by distinct booking ID. The selected input file, worksheet and columns are shown above the table. Each review row explains what the two sources contain and links to the first relevant cell in each source copy. When a booking has multiple source rows, the table shows several cell addresses, and all corresponding evidence cells are highlighted in the source copies. When a file has no record for the booking ID, its source cell column displays that explicitly.

The other two tabs copy the values in the selected source worksheets, including extra columns and the original cell positions. Excel formula cells show the saved values. Sheet styles, formulas, and sheets outside the comparison are outside the source copies. For CSV inputs, the sheet row number is the CSV record number and a quoted multiline field belongs to one record. Original input files are read only. The optional `.csv` report keeps its machine-readable English columns and prefixes formula-like booking IDs with an apostrophe.

## Report language

Use `--report-language ko` for Korean (`비교 결과`, `예약표 원본`, `정산표 원본`) or `--report-language en` for English (`Review`, `Reservation source`, `Settlement source`). The CLI defaults to English. For a custom language, run `python3 scripts/reconcile.py --report-label-template` and save a translation of the JSON values to a UTF-8 file. Preserve each key and any placeholders in braces such as `{expected}`. Pass it as `--report-labels language.json` on the comparison run. Source names, IDs, currencies, and payout values are unaffected by the chosen report language.

| Issue | Meaning |
| --- | --- |
| `MISSING_SETTLEMENT` | An expected payout appears only in the reservation CSV. |
| `UNMATCHED_SETTLEMENT` | A payout appears only in the settlement CSV. |
| `DUPLICATE_BOOKING_ID` | At least one input contains the ID more than once. Review all listed records before comparing. |
| `CURRENCY_MISMATCH` | One record per side, with different currency codes. |
| `AMOUNT_MISMATCH` | One record per side in the same currency, with different amounts. |

Matched bookings appear in the JSON summary on standard output. The comparison uses exact decimal equality and does not combine installments or convert currencies. An exception report is a review queue. For example, an absent payout could be scheduled for the next export period. Invalid records or headers stop the run with an error, and the output path must be new.
