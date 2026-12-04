"""Compare two lodging payout exports and write a local exception report."""

import argparse
from collections import Counter, defaultdict
import csv
from dataclasses import dataclass
from decimal import Decimal
from itertools import islice
import json
import os
from pathlib import Path
import re
from string import Formatter
import sys
from tempfile import TemporaryDirectory
import unicodedata
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile


AMOUNT = re.compile(r"[+-]?[0-9]{1,18}(?:\.[0-9]{1,6})?")
CURRENCY = re.compile(r"[A-Za-z]{3}")
IDENTIFIER_SAMPLE = re.compile(r"(?=.*[0-9])[\w./-]{2,64}")
FORMULA_PREFIXES = ("=", "+", "-", "@", "＝", "＋", "－", "＠")
REPORT_COLUMNS = (
    "issue", "booking_id", "reservation_rows", "settlement_rows",
    "expected_currency", "settled_currency", "expected_amount", "settled_amount",
    "difference",
)
SHARED_ALIASES = {
    "id": ("booking id", "reservation id", "booking number", "reservation number",
           "booking reference", "reservation reference", "confirmation number", "order id",
           "예약번호", "예약 ID", "예약코드", "예약참조번호", "주문번호"),
    "currency": ("currency", "currency code", "payout currency", "settlement currency",
                 "통화", "통화코드", "정산통화", "지급통화"),
}
AMOUNT_ALIASES = {
    "reservation": ("expected amount", "expected payout", "expected net payout",
                    "expected settlement", "expected net amount", "예상 정산액", "예상 지급액",
                    "정산 예정 금액", "정산 예정액", "예상 실수령액", "예정 정산액"),
    "settlement": ("settled amount", "actual payout", "actual net payout", "net payout",
                   "actual settlement", "actual net amount", "amount paid", "실정산액",
                   "실제 정산액", "실제 지급액", "실지급액", "입금액"),
}
REVIEW_ALIASES = {
    "id": ("id", "number", "reference", "참조번호", "번호"),
    "currency": ("ccy", "국가코드", "화폐"),
    "amount": ("amount", "net amount", "payout", "settlement amount", "booking amount",
               "gross amount", "total", "금액", "정산액", "지급액", "결제금액", "예약금액",
               "총액", "수수료 제외 금액"),
}

REPORT_LABELS = {
    "en": {
        "sheet_review": "Review", "sheet_reservation": "Reservation source", "sheet_settlement": "Settlement source",
        "title": "Settlement comparison", "headline": "{bookings} bookings compared · {matched} matched · {review} to check",
        "source": "{role}  {file} ({sheet}) · Booking ID {id} · Payout {amount} · Currency {currency}",
        "how_to_read": "Select a cell reference to open its source. Shaded cells mark the evidence used in the comparison.",
        "all_matched": "Every booking matched on ID, amount and currency.", "no_bookings": "The selected sheets contain no bookings.",
        "AMOUNT_MISMATCH": "Amount mismatch", "CURRENCY_MISMATCH": "Currency mismatch",
        "DUPLICATE_BOOKING_ID": "Duplicate booking ID", "MISSING_SETTLEMENT": "Missing settlement",
        "UNMATCHED_SETTLEMENT": "Unmatched settlement",
        "fact_AMOUNT_MISMATCH": "Expected {expected}. Paid {settled}, which is {delta} {direction} than expected.",
        "fact_CURRENCY_MISMATCH": "The reservation shows {expected}. The settlement shows {settled}. The currencies differ.",
        "fact_DUPLICATE_BOOKING_ID": "Reservation file has {reservation_rows} row(s) ({expected}). Settlement file has {settlement_rows} row(s) ({settled}).",
        "fact_MISSING_SETTLEMENT": "The reservation shows {expected}. This booking ID is absent from the settlement file.",
        "fact_UNMATCHED_SETTLEMENT": "The settlement shows {settled}. This booking ID is absent from the reservation file.",
        "less": "less", "more": "more", "none": "No matching record", "more_items": "and {count} more",
        "issue": "Issue", "booking_id": "Booking ID", "fact": "What the two files show",
        "reservation_ref": "Reservation cells", "settlement_ref": "Settlement cells",
        "reservation": "Reservation", "settlement": "Settlement",
    },
    "ko": {
        "sheet_review": "비교 결과", "sheet_reservation": "예약표 원본", "sheet_settlement": "정산표 원본",
        "title": "숙소 정산 비교 결과", "headline": "예약 {bookings}건 비교 · {matched}건 일치 · {review}건 확인 필요",
        "source": "{role}  {file} ({sheet}) · 예약번호 {id} · 정산액 {amount} · 통화 {currency}",
        "how_to_read": "표에서 셀 주소를 누르면 원본으로 이동해요. 원본에서 비교에 사용한 근거 셀에 색을 표시했어요.",
        "all_matched": "모든 예약의 번호, 금액, 통화가 일치해요.", "no_bookings": "선택한 파일에 비교할 예약이 없어요.",
        "AMOUNT_MISMATCH": "금액 차이", "CURRENCY_MISMATCH": "통화 다름",
        "DUPLICATE_BOOKING_ID": "예약번호 중복", "MISSING_SETTLEMENT": "정산표에 없음",
        "UNMATCHED_SETTLEMENT": "예약표에 없음",
        "fact_AMOUNT_MISMATCH": "예상 {expected}, 실제 {settled}예요. 실제 정산액이 {delta} {direction}.",
        "fact_CURRENCY_MISMATCH": "예약표에는 {expected}, 정산표에는 {settled}로 표시돼요. 두 파일의 통화가 달라요.",
        "fact_DUPLICATE_BOOKING_ID": "같은 예약번호가 예약표에 {reservation_rows}줄 ({expected}), 정산표에 {settlement_rows}줄 ({settled}) 있어요.",
        "fact_MISSING_SETTLEMENT": "예약표에 예상 정산액 {expected}가 있어요. 정산표에서 같은 예약번호를 찾지 못했어요.",
        "fact_UNMATCHED_SETTLEMENT": "정산표에 실제 정산액 {settled}가 있어요. 예약표에서 같은 예약번호를 찾지 못했어요.",
        "less": "적어요", "more": "많아요", "none": "해당 기록 없음", "more_items": "외 {count}개",
        "issue": "확인 사유", "booking_id": "예약번호", "fact": "두 파일에서 확인한 내용",
        "reservation_ref": "예약표 원본 셀", "settlement_ref": "정산표 원본 셀",
        "reservation": "예약표", "settlement": "정산표",
    },
}


class InputError(Exception):
    """The file cannot be compared with the supplied column mapping."""


@dataclass(frozen=True)
class Entry:
    record: int
    amount: Decimal
    currency: str


@dataclass
class Table:
    sheet: str
    rows: list
    snapshot: list = None


@dataclass
class SourceData:
    table: Table
    entries: dict
    columns: dict


def key(label):
    return "".join(char for char in unicodedata.normalize("NFKC", label).casefold() if char.isalnum())


def excel_library():
    try:
        import openpyxl
    except ModuleNotFoundError as exc:
        raise InputError("Excel support requires openpyxl 3.1 in this Python environment.") from exc
    return openpyxl


def read_tables(path, sheet=None, limit=None, snapshot=False):
    kind = path.suffix.lower()
    if kind == ".csv":
        if sheet:
            raise InputError(f"{path}: CSV files have no worksheets.")
        with path.open(encoding="utf-8-sig", newline="") as stream:
            reader = csv.reader(stream, strict=True)
            try:
                return [Table("", list(islice(reader, limit)))]
            except csv.Error as exc:
                raise InputError(f"{path}, physical line {reader.line_num}: {exc}") from exc
            except UnicodeDecodeError as exc:
                raise InputError(f"{path}: expected UTF-8 text.") from exc
    if kind != ".xlsx":
        raise InputError(f"{path}: use an .xlsx or .csv input.")

    openpyxl = excel_library()
    book = openpyxl.load_workbook(path, read_only=True, data_only=True, keep_links=False)
    try:
        sheets = [item for item in book.worksheets if item.sheet_state == "visible"]
        if sheet:
            sheets = [item for item in sheets if item.title == sheet]
            if not sheets:
                raise InputError(f"{path}: visible worksheet {sheet!r} was not found.")
        tables = []
        for item in sheets:
            table = Table(item.title, [], [] if snapshot else None)
            for row in islice(item.rows, limit):
                table.rows.append(list(map(excel_value, row)))
                if snapshot:
                    table.snapshot.append([(cell.value, cell.number_format) for cell in row])
            tables.append(table)
        return tables
    finally:
        book.close()


def excel_value(cell):
    value = cell.value
    if type(value) is int and value >= 0 and cell.number_format and re.fullmatch("0{2,}", cell.number_format):
        return str(value).zfill(len(cell.number_format))
    if isinstance(value, float):
        return format(Decimal(str(value)), "f")
    return str(value) if value is not None else ""


def alias_roles(kind, weak=False):
    raw = REVIEW_ALIASES if weak else {**SHARED_ALIASES, "amount": AMOUNT_ALIASES[kind]}
    return {role: {key(value) for value in names} for role, names in raw.items()}


def possible_headers(table, strong, weak, requested, explicit):
    if requested:
        return [requested] if requested <= len(table.rows) else []
    likely = []
    for index, row in enumerate(table.rows[:20], start=1):
        labels = {key(cell.strip()) for cell in row}
        coverage = sum(bool(labels & (strong[role] | weak[role])) for role in strong)
        if coverage >= 2 or (explicit and explicit.issubset({cell.strip() for cell in row})):
            likely.append(index)
    return likely


def profile(values, role):
    if role == "amount":
        return sum(AMOUNT.fullmatch(value) is not None for value in values)
    if role == "currency":
        return sum(CURRENCY.fullmatch(value) is not None for value in values)
    return sum(bool(value) and not any(unicodedata.category(char) in {"Cc", "Cf"} for char in value)
               for value in values)


def describe_table(table, number, strong, weak, columns, fixed_currency, path):
    headers = [value.strip() for value in table.rows[number - 1]]
    samples = table.rows[number:number + 12]
    fields = {}
    for role, override in columns.items():
        if role == "currency" and fixed_currency:
            fields[role] = {"selected": None, "fixed_currency": fixed_currency, "options": []}
            continue
        if override and headers.count(override) != 1:
            problem = "missing" if override not in headers else "ambiguous"
            raise InputError(f"{path}: {problem} column {override!r}.")
        options = []
        for index, name in enumerate(headers):
            if not name:
                continue
            label = key(name)
            values = [row[index].strip() for row in samples if index < len(row) and row[index].strip()]
            compatible = profile(values, role)
            if override == name or label in strong[role]:
                evidence = "explicit" if override == name else "recognized_header"
            elif label in weak[role]:
                evidence = "ambiguous_header"
            elif values and compatible == len(values) and (role != "id" or all(map(IDENTIFIER_SAMPLE.fullmatch, values))):
                evidence = "compatible_values_only"
            else:
                continue
            options.append({"column": name, "evidence": evidence,
                            "sample_values": len(values), "compatible_values": compatible})
        recognized = [item["column"] for item in options if item["evidence"] == "recognized_header"]
        if len(recognized) != len(set(recognized)):
            raise InputError(f"{path}: ambiguous column {next(name for name in recognized if recognized.count(name) > 1)!r}.")
        chosen = override or (recognized[0] if len(recognized) == 1 else None)
        if chosen and headers.count(chosen) != 1:
            raise InputError(f"{path}: ambiguous column {chosen!r}.")
        rank = {"explicit": 0, "recognized_header": 1, "ambiguous_header": 2, "compatible_values_only": 3}
        options.sort(key=lambda item: (rank[item["evidence"]], -item["compatible_values"]))
        fields[role] = {"selected": chosen, "options": options[:6]}
    selected = [item["selected"] for item in fields.values() if item["selected"]]
    if len(selected) != len(set(selected)):
        raise InputError(f"{path}: select distinct ID, amount and currency columns.")
    return {"sheet": table.sheet or None, "header_row": number, "headers": headers, "fields": fields}


def inspect_source(path, kind, args):
    sheet = getattr(args, f"{kind}_sheet")
    requested = getattr(args, f"{kind}_header_row")
    fixed = getattr(args, f"{kind}_currency")
    columns = {role: getattr(args, f"{kind}_{role}_column") for role in ("id", "amount", "currency")}
    if requested is not None and requested < 1:
        raise InputError(f"{path}: header row must be positive.")
    if fixed and (not CURRENCY.fullmatch(fixed) or columns["currency"]):
        raise InputError(f"{path}: supply a three-letter fixed currency or a currency column.")
    fixed = fixed.upper() if fixed else None

    strong, weak = alias_roles(kind), alias_roles(kind, weak=True)
    tables = read_tables(path, sheet, max(32, (requested or 0) + 12))
    explicit = {name for name in columns.values() if name}
    possible = [(table, number) for table in tables
                for number in possible_headers(table, strong, weak, requested, explicit)]
    inferred = bool(possible)
    if not possible:
        if requested:
            raise InputError(f"{path}: header row {requested} was not found.")
        possible = [(table, index) for table in tables for index, row in enumerate(table.rows[:20], start=1)
                    if any(cell.strip() for cell in row)][:1]
    if not possible:
        raise InputError(f"{path}: missing header row.")

    descriptions = [describe_table(table, number, strong, weak, columns, fixed, path)
                    for table, number in possible]
    selected = descriptions[0] if len(descriptions) == 1 and (inferred or len(tables) == 1) else None
    return {"file": path.name, "worksheets": [table.sheet for table in tables if table.sheet],
            "selected_table": selected, "candidates": descriptions if selected is None else []}


def read_entries(path, description, snapshot=False):
    table, = read_tables(path, description["sheet"], snapshot=snapshot)
    header_row = description["header_row"]
    headers = [name.strip() for name in table.rows[header_row - 1]]
    fields = description["fields"]
    id_column = fields["id"]["selected"]
    amount_column = fields["amount"]["selected"]
    currency_column = fields["currency"]["selected"]
    fixed_currency = fields["currency"].get("fixed_currency")
    selected = [id_column, amount_column] + ([currency_column] if currency_column else [])
    if any(headers.count(column) != 1 for column in selected):
        raise InputError(f"{path}: the selected headers changed since inspection.")
    id_index, amount_index = headers.index(id_column), headers.index(amount_column)
    currency_index = headers.index(currency_column) if currency_column else None

    entries = defaultdict(list)
    for number, row in enumerate(table.rows[header_row:], start=header_row + 1):
        if not row or (table.sheet and not any(cell.strip() for cell in row)):
            continue
        location = f"{path}, sheet {table.sheet!r}, row {number}" if table.sheet else f"{path}, record {number}"
        if not table.sheet and len(row) != len(headers):
            raise InputError(f"{location}: expected {len(headers)} fields, got {len(row)}.")
        booking_id = row[id_index].strip() if id_index < len(row) else ""
        amount = row[amount_index].strip() if amount_index < len(row) else ""
        currency = fixed_currency or (row[currency_index].strip() if currency_index < len(row) else "")
        if not profile([booking_id], "id"):
            raise InputError(f"{location}: invalid booking ID in {id_column!r}.")
        if not AMOUNT.fullmatch(amount):
            raise InputError(f"{location}: expected a plain decimal in {amount_column!r}.")
        if not CURRENCY.fullmatch(currency):
            raise InputError(f"{location}: expected a three-letter currency in {currency_column!r}.")
        entries[booking_id].append(Entry(number, Decimal(amount), currency.upper()))
    return SourceData(table, entries, {"id": id_index + 1, "amount": amount_index + 1,
                                       "currency": currency_index + 1 if currency_index is not None else None})


def find_issue(reservations, settlements):
    if len(reservations) > 1 or len(settlements) > 1:
        return "DUPLICATE_BOOKING_ID", None
    if not settlements:
        return "MISSING_SETTLEMENT", None
    if not reservations:
        return "UNMATCHED_SETTLEMENT", None
    expected, actual = reservations[0], settlements[0]
    if expected.currency != actual.currency:
        return "CURRENCY_MISMATCH", None
    if expected.amount != actual.amount:
        return "AMOUNT_MISMATCH", actual.amount - expected.amount
    return None, None


def report_row(issue, booking_id, reservations, settlements, difference):
    expected = reservations[0] if len(reservations) == 1 else None
    actual = settlements[0] if len(settlements) == 1 else None
    return (
        issue,
        booking_id,
        ",".join(str(entry.record) for entry in reservations),
        ",".join(str(entry.record) for entry in settlements),
        expected.currency if expected else "",
        actual.currency if actual else "",
        format(expected.amount, "f") if expected else "",
        format(actual.amount, "f") if actual else "",
        format(difference, "f") if difference is not None else "",
    )


def reconcile(reservations, settlements):
    issues = Counter()
    rows = []
    booking_ids = reservations.keys() | settlements.keys()
    for booking_id in sorted(booking_ids):
        expected = reservations.get(booking_id, ())
        actual = settlements.get(booking_id, ())
        issue, difference = find_issue(expected, actual)
        if issue:
            issues[issue] += 1
            rows.append(report_row(issue, booking_id, expected, actual, difference))
    summary = {
        "reservation_rows": sum(map(len, reservations.values())),
        "settlement_rows": sum(map(len, settlements.values())),
        "booking_ids": len(booking_ids),
        "matched": len(booking_ids) - len(rows),
        "exceptions": len(rows),
        "by_issue": dict(sorted(issues.items())),
    }
    return rows, summary


def write_csv(path, rows):
    with path.open("w", encoding="utf-8-sig", newline="") as stream:
        writer = csv.writer(stream)
        writer.writerow(REPORT_COLUMNS)
        for issue, booking_id, *details in rows:
            safe_id = "'" + booking_id if booking_id.startswith(FORMULA_PREFIXES) else booking_id
            writer.writerow((issue, safe_id, *details))


def literal_cell(sheet, row, column, value):
    if isinstance(value, str) and (len(value) > 32767 or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", value)):
        raise InputError(f"{sheet.title}, row {row}, column {column}: text cannot be stored in Excel.")
    cell = sheet.cell(row, column, value)
    if isinstance(value, str):
        cell.data_type = "s"
    return cell


def mark_header(sheet, row, columns):
    from openpyxl.styles import Alignment, Font, PatternFill

    for index in columns:
        cell = sheet.cell(row, index)
        cell.font = Font(color="FFFFFF", bold=True)
        cell.fill = PatternFill("solid", fgColor="183C38")
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    sheet.row_dimensions[row].height = 24


def format_fields(template):
    fields = set()
    for _, name, spec, conversion in Formatter().parse(template):
        if name is not None:
            if not name.isidentifier() or spec or conversion:
                raise ValueError("Invalid report field")
            fields.add(name)
    return fields


def read_report_labels(language, path):
    if not path:
        return REPORT_LABELS[language or "en"]
    try:
        labels = json.loads(path.read_text(encoding="utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise InputError(f"{path}: provide a UTF-8 JSON report translation.") from exc
    if not isinstance(labels, dict) or labels.keys() != REPORT_LABELS["en"].keys():
        raise InputError(f"{path}: preserve every key from --report-label-template.")
    for name, label in labels.items():
        if (not isinstance(label, str) or not label.strip() or len(label) > 512
                or any(unicodedata.category(char) == "Cc" for char in label)):
            raise InputError(f"{path}: invalid translation for {name!r}.")
        try:
            if format_fields(label) != format_fields(REPORT_LABELS["en"][name]):
                raise ValueError("Report fields changed")
        except ValueError as exc:
            raise InputError(f"{path}: preserve the placeholders in {name!r}.") from exc
    titles = [labels[name] for name in ("sheet_review", "sheet_reservation", "sheet_settlement")]
    if any(len(title) > 31 or re.search(r"[\\/:?*\[\]]", title) or title.startswith("'") or title.endswith("'")
           for title in titles) or len({title.strip().casefold() for title in titles}) != len(titles):
        raise InputError(f"{path}: use three distinct Excel sheet names of at most 31 characters.")
    return labels


def show_money(currency, amount):
    amount = format(amount, "f")
    if currency in {"USD", "EUR", "GBP", "CAD", "AUD"}:
        whole, _, fractional = amount.partition(".")
        amount = whole + "." + fractional.ljust(2, "0")
    return f"{currency} {amount}"


def short_list(items, labels, limit, total=None):
    if not items:
        return labels["none"]
    display = ", ".join(items[:limit])
    remaining = (len(items) if total is None else total) - limit
    if remaining > 0:
        display += " " + labels["more_items"].format(count=remaining)
    return display


def comparison_fact(issue, expected, actual, labels):
    amounts = {side: short_list([show_money(item.currency, item.amount) for item in entries[:3]], labels, 3, len(entries))
               for side, entries in (("expected", expected), ("settled", actual))}
    facts = {**amounts,
             "reservation_rows": len(expected), "settlement_rows": len(actual)}
    if issue == "AMOUNT_MISMATCH":
        difference = actual[0].amount - expected[0].amount
        facts["delta"] = show_money(expected[0].currency, abs(difference))
        facts["direction"] = labels["less" if difference < 0 else "more"]
    return labels[f"fact_{issue}"].format(**facts)


def write_source(sheet, data, header):
    from openpyxl.utils import get_column_letter

    table = data.table
    for number, row in enumerate(table.rows, start=1):
        for index, text in enumerate(row, start=1):
            value, number_format = table.snapshot[number - 1][index - 1] if table.snapshot is not None else (text, None)
            if value is None or value == "":
                continue
            cell = literal_cell(sheet, number, index, value)
            if number_format:
                cell.number_format = number_format
    selected = [index for index in data.columns.values() if index is not None]
    mark_header(sheet, header, selected)
    sheet.freeze_panes = f"A{header + 1}"
    sheet.sheet_view.showGridLines = True
    headers = table.rows[header - 1]
    for index, name in enumerate(headers, start=1):
        sheet.column_dimensions[get_column_letter(index)].width = max(17, min(34, len(name) * 2 + 4))


def link_to(cell, sheet, coordinate):
    from openpyxl.styles import Font
    from openpyxl.utils import quote_sheetname
    from openpyxl.worksheet.hyperlink import Hyperlink

    cell.hyperlink = Hyperlink(ref=cell.coordinate, location=f"{quote_sheetname(sheet.title)}!{coordinate}")
    cell.font = Font(color="126356", underline="single")


def evidence_cells(sheet, entries, columns, issue):
    from openpyxl.styles import PatternFill

    field = {"AMOUNT_MISMATCH": "amount", "CURRENCY_MISMATCH": "currency"}.get(issue, "id")
    target = columns[field] or columns["id"]
    highlighted = []
    fill = PatternFill("solid", fgColor="FCE6AB")
    for entry in entries:
        cell = sheet.cell(entry.record, target)
        cell.fill = fill
        other = columns["amount"] if field == "id" else columns["id"]
        sheet.cell(entry.record, other).fill = fill
        highlighted.append(cell.coordinate)
    return highlighted


def add_review_header(sheet, summary, sources, snapshots, labels):
    from openpyxl.styles import Alignment, Font

    headline = labels["headline"].format(bookings=summary["booking_ids"], matched=summary["matched"], review=summary["exceptions"])
    for row, value, height in ((1, labels["title"], 29), (2, headline, 25), (6, labels["how_to_read"], 26)):
        sheet.merge_cells(start_row=row, start_column=1, end_row=row, end_column=5)
        cell = literal_cell(sheet, row, 1, value)
        cell.font = Font(size=17 if row == 1 else 11, bold=row < 3, color="183C38")
        cell.alignment = Alignment(wrap_text=True, vertical="center")
        sheet.row_dimensions[row].height = height
    for row, (role, source) in enumerate(sources.items(), start=4):
        description = source["selected_table"]
        fields = description["fields"]
        caption = labels["source"].format(role=labels[role], file=source["file"], sheet=description["sheet"] or "CSV",
                                          id=fields["id"]["selected"], amount=fields["amount"]["selected"],
                                          currency=fields["currency"]["selected"] or fields["currency"]["fixed_currency"])
        sheet.merge_cells(start_row=row, start_column=1, end_row=row, end_column=5)
        cell = literal_cell(sheet, row, 1, caption)
        cell.alignment = Alignment(wrap_text=True, vertical="center")
        sheet.row_dimensions[row].height = 25
        link_to(cell, snapshots[role], f"A{description['header_row']}")


def write_xlsx(path, rows, summary, sources, datasets, labels):
    openpyxl = excel_library()
    from openpyxl.styles import Alignment, PatternFill
    from openpyxl.utils import get_column_letter

    workbook = openpyxl.Workbook()
    review = workbook.active
    review.title = labels["sheet_review"]
    snapshots = {}
    for role, data in datasets.items():
        snapshots[role] = workbook.create_sheet(labels[f"sheet_{role}"])
        write_source(snapshots[role], data, sources[role]["selected_table"]["header_row"])
    add_review_header(review, summary, sources, snapshots, labels)
    headers = ("booking_id", "issue", "fact", "reservation_ref", "settlement_ref")
    for column, label in enumerate(headers, start=1):
        literal_cell(review, 8, column, labels[label])
    mark_header(review, 8, range(1, 6))
    widths = (15, 22, 71, 20, 20)
    for column, width in enumerate(widths, start=1):
        review.column_dimensions[get_column_letter(column)].width = width
    for number, (issue, booking_id, *_) in enumerate(rows, start=9):
        expected = datasets["reservation"].entries.get(booking_id, ())
        actual = datasets["settlement"].entries.get(booking_id, ())
        fact = comparison_fact(issue, expected, actual, labels)
        for column, value in enumerate((booking_id, labels[issue], fact), start=1):
            cell = literal_cell(review, number, column, value)
            cell.alignment = Alignment(vertical="center", wrap_text=True)
        review.cell(number, 1).number_format = "@"
        longest = sum(2 if unicodedata.east_asian_width(char) in "WF" else 1 for char in fact)
        review.row_dimensions[number].height = 18 * (1 + longest // (widths[2] - 5))
        for column, (role, entries) in enumerate((("reservation", expected), ("settlement", actual)), start=4):
            sheet = snapshots[role]
            addresses = evidence_cells(sheet, entries, datasets[role].columns, issue)
            cell = literal_cell(review, number, column, short_list(addresses, labels, 4))
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            if addresses:
                link_to(cell, sheet, addresses[0])
        if number % 2:
            for cell in review[number]:
                cell.fill = PatternFill("solid", fgColor="F2F7F5")
    if rows:
        review.auto_filter.ref = f"A8:E{review.max_row}"
    else:
        review.merge_cells("A9:E9")
        literal_cell(review, 9, 1, labels["all_matched" if summary["booking_ids"] else "no_bookings"])
    review.freeze_panes = "A9"
    review.sheet_view.showGridLines = False
    workbook.save(path)


def write_report(path, rows, summary, sources, datasets, labels):
    kind = path.suffix.lower()
    if kind not in {".xlsx", ".csv"}:
        raise InputError("Output filename must end in .xlsx or .csv.")
    # Publish the complete file at once and let the filesystem reject existing paths.
    with TemporaryDirectory(dir=path.parent) as workdir:
        temporary = Path(workdir) / f"report{kind}"
        if kind == ".xlsx":
            write_xlsx(temporary, rows, summary, sources, datasets, labels)
        else:
            write_csv(temporary, rows)
        try:
            os.link(temporary, path)
        except FileExistsError as exc:
            raise InputError(f"Output already exists: {path}. Choose a new report path.") from exc


def unresolved(source):
    table = source["selected_table"]
    return table is None or any(not (field["selected"] or field.get("fixed_currency"))
                                for field in table["fields"].values())


def show_inspection(status, sources, **details):
    print(json.dumps({"status": status, "sources": sources, **details}, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reservations", nargs="?", type=Path, help=".xlsx or .csv of bookings and expected net payouts")
    parser.add_argument("settlements", nargs="?", type=Path, help=".xlsx or .csv of actual payouts")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--inspect", action="store_true", help="analyze inputs and suggest a mapping without writing a report")
    mode.add_argument("--output", type=Path, help="new .xlsx or .csv report path")
    mode.add_argument("--report-label-template", action="store_true", help="print English labels to translate for Excel")
    localization = parser.add_mutually_exclusive_group()
    localization.add_argument("--report-language", choices=sorted(REPORT_LABELS), help="built-in Excel report language")
    localization.add_argument("--report-labels", type=Path, help="JSON with a complete translated set of Excel labels")
    parser.add_argument("--allow-no-overlap", action="store_true", help="confirm both files may have no shared IDs")
    for source, amount in (("reservation", "expected_amount"), ("settlement", "settled_amount")):
        parser.add_argument(f"--{source}-sheet", help="select a visible worksheet by name")
        parser.add_argument(f"--{source}-header-row", type=int, help="select a one-based header row")
        parser.add_argument(f"--{source}-id-column", help="explicit header such as booking_id")
        parser.add_argument(f"--{source}-amount-column", help=f"explicit header such as {amount}")
        parser.add_argument(f"--{source}-currency-column", help="explicit header such as currency")
        parser.add_argument(f"--{source}-currency", help="confirmed fixed currency for the entire file")
    args = parser.parse_args()
    if args.report_label_template:
        print(json.dumps(REPORT_LABELS["en"], ensure_ascii=False, indent=2))
        return 0
    if args.reservations is None or args.settlements is None:
        parser.error("reservations and settlements are required for inspection and reporting")
    if (args.report_language or args.report_labels) and (not args.output or args.output.suffix.lower() != ".xlsx"):
        parser.error("report translations apply to .xlsx output")

    try:
        sources = {
            "reservation": inspect_source(args.reservations, "reservation", args),
            "settlement": inspect_source(args.settlements, "settlement", args),
        }
        if any(unresolved(source) for source in sources.values()):
            show_inspection("confirmation_required", sources, reason="worksheet_or_column_mapping")
            return 0 if args.inspect else 3
        capture = bool(args.output and args.output.suffix.lower() == ".xlsx")
        datasets = {
            "reservation": read_entries(args.reservations, sources["reservation"]["selected_table"], capture),
            "settlement": read_entries(args.settlements, sources["settlement"]["selected_table"], capture),
        }
        reservations = datasets["reservation"].entries
        settlements = datasets["settlement"].entries
        overlap = len(reservations.keys() & settlements.keys())
        if reservations and settlements and overlap == 0 and not args.allow_no_overlap:
            show_inspection("confirmation_required", sources, reason="no_shared_booking_ids", shared_ids=0)
            return 0 if args.inspect else 3
        if args.inspect:
            show_inspection("ready", sources, shared_ids=overlap)
            return 0
        rows, summary = reconcile(reservations, settlements)
        summary["sources"] = sources
        labels = read_report_labels(args.report_language, args.report_labels)
        write_report(args.output, rows, summary, sources, datasets, labels)
    except (InputError, OSError, BadZipFile, ParseError) as exc:
        parser.exit(2, f"Error: {exc}\n")
    print(json.dumps(summary, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
