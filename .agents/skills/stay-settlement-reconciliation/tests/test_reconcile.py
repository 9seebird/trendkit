import csv
from importlib.util import find_spec
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest


SKILL = Path(__file__).resolve().parents[1]


class ReconcileTest(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        self.script = self.directory / "standalone.py"
        shutil.copyfile(SKILL / "scripts/reconcile.py", self.script)
        self.output = self.directory / "exceptions.csv"

    def run_cli(self, reservations, settlements, *flags):
        mode = ["--inspect"] if "--inspect" in flags else ["--output", str(self.output)]
        return subprocess.run(
            [sys.executable, "-I", str(self.script), str(reservations), str(settlements),
             *mode, *(flag for flag in flags if flag != "--inspect")],
            cwd=self.directory, capture_output=True, text=True, encoding="utf-8",
        )

    def inputs(self, reservations, settlements):
        files = (self.directory / "reservations.csv", self.directory / "settlements.csv")
        files[0].write_text(reservations, encoding="utf-8-sig")
        files[1].write_text(settlements, encoding="utf-8-sig")
        return files

    def report(self):
        with self.output.open(encoding="utf-8-sig", newline="") as stream:
            return list(csv.DictReader(stream))

    def test_packaged_examples(self):
        examples = SKILL / "examples"
        result = self.run_cli(examples / "reservations.csv", examples / "settlements.csv")
        self.assertEqual(result.returncode, 0, result.stderr)
        summary = json.loads(result.stdout)
        self.assertEqual((summary["reservation_rows"], summary["settlement_rows"]), (8, 8))
        self.assertEqual((summary["matched"], summary["exceptions"]), (2, 6))
        report = {row["booking_id"]: row for row in self.report()}
        self.assertEqual({key: row["issue"] for key, row in report.items()}, {
            "0002": "AMOUNT_MISMATCH",
            "0003": "MISSING_SETTLEMENT",
            "0004": "UNMATCHED_SETTLEMENT",
            "0005": "DUPLICATE_BOOKING_ID",
            "0006": "DUPLICATE_BOOKING_ID",
            "0007": "CURRENCY_MISMATCH",
        })
        self.assertEqual(report["0002"]["difference"], "-4.50")
        self.assertEqual(report["0005"]["reservation_rows"], "5,6")
        self.assertEqual(report["0006"]["settlement_rows"], "6,7")
        self.assertEqual(report["0006"]["settled_amount"], "")
        self.assertEqual(report["0007"]["difference"], "")

    def test_custom_headers_bom_and_formula_like_ids(self):
        files = self.inputs(
            '예약번호,예상정산,통화,메모\n =001 ,0.300001,usd,"two\nlines"\n001,0,USD,note\n',
            'Payout currency,Amount,Reference\nUSD,0.3,=001\nUSD,0.0,001\n',
        )
        result = self.run_cli(
            *files, "--reservation-id-column", "예약번호", "--reservation-amount-column", "예상정산",
            "--reservation-currency-column", "통화", "--settlement-id-column", "Reference",
            "--settlement-amount-column", "Amount", "--settlement-currency-column", "Payout currency",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["matched"], 1)
        row, = self.report()
        self.assertEqual((row["booking_id"], row["difference"], row["reservation_rows"]),
                         ("'=001", "-0.000001", "2"))

    def test_duplicate_on_both_sides_is_one_exception(self):
        files = self.inputs(
            "booking_id,expected_amount,currency\n01,10,USD\n01,10,USD\n",
            "booking_id,settled_amount,currency\n01,10,USD\n01,10,USD\n",
        )
        result = self.run_cli(*files)
        self.assertEqual(result.returncode, 0, result.stderr)
        row, = self.report()
        self.assertEqual((row["issue"], row["reservation_rows"], row["settlement_rows"], row["difference"]),
                         ("DUPLICATE_BOOKING_ID", "2,3", "2,3", ""))

    def test_invalid_records_do_not_publish_report(self):
        valid_header = "booking_id,expected_amount,currency\n"
        for reservations, expected_error in (
            (valid_header + '01,"1,000.00",USD\n', "plain decimal"),
            (valid_header + "01,1,K₩W\n", "three-letter currency"),
            (valid_header + "01,10\n", "expected 3 fields"),
            (valid_header + "01,1e3,USD\n", "plain decimal"),
            (valid_header + " ,10,USD\n", "invalid booking ID"),
            (valid_header + '01,10,"USD\n', "physical line"),
            ("booking_id,booking_id,expected_amount,currency\n", "ambiguous column"),
        ):
            with self.subTest(expected_error=expected_error, reservations=reservations):
                result = self.run_cli(*self.inputs(reservations, "booking_id,settled_amount,currency\n"))
                self.assertEqual(result.returncode, 2)
                self.assertIn(expected_error, result.stderr)
                self.assertFalse(self.output.exists())

    def test_existing_output_is_preserved(self):
        files = self.inputs(
            "booking_id,expected_amount,currency\n", "booking_id,settled_amount,currency\n",
        )
        self.output.write_bytes(b"existing report")
        result = self.run_cli(*files)
        self.assertEqual(result.returncode, 2)
        self.assertIn("Output already exists", result.stderr)
        self.assertEqual(self.output.read_bytes(), b"existing report")

    def test_header_only_inputs_yield_header_only_report(self):
        result = self.run_cli(*self.inputs(
            "booking_id,expected_amount,currency\n", "booking_id,settled_amount,currency\n",
        ))
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["booking_ids"], 0)
        self.assertEqual(self.report(), [])
        self.assertTrue(self.output.read_text(encoding="utf-8-sig").startswith("issue,booking_id,"))

    def test_no_shared_ids_requires_confirmation(self):
        files = self.inputs("booking_id,expected_amount,currency\n001,10,USD\n",
                            "booking_id,settled_amount,currency\n002,10,USD\n")
        result = self.run_cli(*files)
        self.assertEqual(result.returncode, 3, result.stderr)
        self.assertEqual(json.loads(result.stdout)["reason"], "no_shared_booking_ids")
        self.assertFalse(self.output.exists())
        confirmed = self.run_cli(*files, "--allow-no-overlap")
        self.assertEqual(confirmed.returncode, 0, confirmed.stderr)
        self.assertEqual(len(self.report()), 2)

    @unittest.skipUnless(find_spec("openpyxl"), "Excel tests need openpyxl")
    def test_excel_direct_input_and_output(self):
        from openpyxl import Workbook, load_workbook

        original = self.directory / "export.xlsx"
        book = Workbook()
        book.active.title = "Notes"
        book.active.append(["Instructions"])
        sheet = book.create_sheet("예약")
        sheet.append(["11월 예약 내역"])
        sheet.append([])
        sheet.append(["정산통화", "예약 번호", "예상 정산액", "원본 메모"])
        sheet.append(["USD", 1, 125.5, "Already paid"])
        sheet.append(["USD", "0002", 240, "Sent with export"])
        sheet["B4"].number_format = "0000"
        book.save(original)
        _, payouts = self.inputs("", "Reservation Number,Actual Payout,Currency Code\n0001,125.50,USD\n0002,235.50,USD\n")
        self.output = self.directory / "report.xlsx"
        inspect = self.run_cli(original, payouts, "--inspect")
        self.assertEqual(inspect.returncode, 0, inspect.stderr)
        proposal = json.loads(inspect.stdout)
        self.assertEqual((proposal["status"], proposal["shared_ids"]), ("ready", 2))
        choice = proposal["sources"]["reservation"]["selected_table"]
        self.assertEqual((choice["sheet"], choice["header_row"]), ("예약", 3))
        result = self.run_cli(original, payouts)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["matched"], 1)
        report = load_workbook(self.output, data_only=True)
        self.addCleanup(report.close)
        self.assertEqual(report.sheetnames, ["Review", "Reservation source", "Settlement source"])
        row = report["Review"][9]
        self.assertEqual(tuple(cell.value for cell in row), (
            "0002", "Amount mismatch", "Expected USD 240.00. Paid USD 235.50, which is USD 4.50 less than expected.",
            "C5", "B3",
        ))
        self.assertEqual(row[0].data_type, "s")
        self.assertIn("export.xlsx (예약)", report["Review"]["A4"].value)
        self.assertEqual(row[3].hyperlink.location, "'Reservation source'!C5")
        self.assertEqual(row[4].hyperlink.location, "'Settlement source'!B3")
        source = report["Reservation source"]
        self.assertEqual(source["C5"].value, 240)
        self.assertEqual(source["D5"].value, "Sent with export")
        self.assertEqual(source["B4"].number_format, "0000")
        self.assertEqual(source["C5"].fill.fgColor.rgb, "00FCE6AB")

    @unittest.skipUnless(find_spec("openpyxl"), "Excel tests need openpyxl")
    def test_korean_report_translates_labels_not_source_values(self):
        from openpyxl import load_workbook

        files = self.inputs("booking_id,expected_amount,currency\n0001,10,USD\n",
                            "booking_id,settled_amount,currency\n0001,9,USD\n")
        self.output = self.directory / "korean.xlsx"
        result = self.run_cli(*files, "--report-language", "ko")
        self.assertEqual(result.returncode, 0, result.stderr)
        book = load_workbook(self.output, data_only=True)
        self.addCleanup(book.close)
        self.assertEqual(book.sheetnames, ["비교 결과", "예약표 원본", "정산표 원본"])
        self.assertEqual(book["비교 결과"]["A2"].value, "예약 1건 비교 · 0건 일치 · 1건 확인 필요")
        self.assertEqual(book["비교 결과"]["B9"].value, "금액 차이")
        self.assertEqual(book["비교 결과"]["A9"].value, "0001")
        self.assertIn("USD 1.00 적어요", book["비교 결과"]["C9"].value)
        self.assertEqual(book["예약표 원본"]["B1"].value, "expected_amount")
        self.assertEqual(book["정산표 원본"]["A2"].value, "0001")

    @unittest.skipUnless(find_spec("openpyxl"), "Excel tests need openpyxl")
    def test_review_links_and_explanations_point_to_observed_evidence(self):
        from openpyxl import load_workbook

        fixtures = SKILL / "examples"
        self.output = self.directory / "review.xlsx"
        result = self.run_cli(fixtures / "reservations.csv", fixtures / "settlements.csv", "--report-language", "ko")
        self.assertEqual(result.returncode, 0, result.stderr)
        book = load_workbook(self.output, data_only=True)
        self.addCleanup(book.close)
        review = book["비교 결과"]
        records = {record[0].value: record for record in review.iter_rows(min_row=9, max_col=5)}
        self.assertEqual(list(records), ["0002", "0003", "0004", "0005", "0006", "0007"])
        self.assertEqual(records["0003"][4].value, "해당 기록 없음")
        self.assertIsNone(records["0003"][4].hyperlink)
        self.assertEqual(records["0004"][3].value, "해당 기록 없음")
        self.assertEqual(records["0005"][3].value, "A5, A6")
        self.assertIn("USD 62.00, USD 62.00", records["0005"][2].value)
        self.assertEqual(records["0006"][4].hyperlink.location, "'정산표 원본'!A6")
        self.assertEqual(records["0007"][3].hyperlink.location, "'예약표 원본'!C8")
        self.assertIn("EUR 189.00", records["0007"][2].value)
        self.assertNotIn("수수료", records["0002"][2].value)

    @unittest.skipUnless(find_spec("openpyxl"), "Excel tests need openpyxl")
    def test_custom_report_template_and_validation(self):
        from openpyxl import load_workbook

        template = subprocess.check_output([sys.executable, "-I", str(self.script), "--report-label-template"],
                                           text=True, encoding="utf-8")
        labels = json.loads(template)
        labels.update(sheet_review="Resumen", sheet_reservation="Reservas", sheet_settlement="Pagos",
                      title="=1+1", headline="{bookings} reservas · {matched} coinciden · {review} por revisar")
        path = self.directory / "labels.json"
        path.write_text(json.dumps(labels), encoding="utf-8")
        files = self.inputs("booking_id,expected_amount,currency\n001,2,EUR\n",
                            "booking_id,settled_amount,currency\n001,2,EUR\n")
        self.output = self.directory / "custom.xlsx"
        result = self.run_cli(*files, "--report-labels", str(path))
        self.assertEqual(result.returncode, 0, result.stderr)
        book = load_workbook(self.output, data_only=False)
        self.addCleanup(book.close)
        self.assertEqual(book.sheetnames, ["Resumen", "Reservas", "Pagos"])
        self.assertEqual(book["Resumen"]["A2"].value, "1 reservas · 1 coinciden · 0 por revisar")
        self.assertEqual(book["Resumen"]["A1"].data_type, "s")
        self.output = self.directory / "invalid.xlsx"
        labels["sheet_review"] = "Origen/"
        path.write_text(json.dumps(labels), encoding="utf-8")
        invalid = self.run_cli(*files, "--report-labels", str(path))
        self.assertEqual(invalid.returncode, 2)
        self.assertIn("distinct Excel sheet names", invalid.stderr)
        self.assertFalse(self.output.exists())
        labels["sheet_review"] = "Resumen"
        labels["headline"] = "{books} reservas · {matched} coinciden · {review} por revisar"
        path.write_text(json.dumps(labels), encoding="utf-8")
        invalid = self.run_cli(*files, "--report-labels", str(path))
        self.assertEqual(invalid.returncode, 2)
        self.assertIn("preserve the placeholders", invalid.stderr)
        self.assertFalse(self.output.exists())

    @unittest.skipUnless(find_spec("openpyxl"), "Excel tests need openpyxl")
    def test_conflicting_sheets_and_unclear_payout_column_require_confirmation(self):
        from openpyxl import Workbook

        original = self.directory / "several-exports.xlsx"
        book = Workbook()
        book.active.title = "October"
        november = book.create_sheet("November")
        for sheet in (book.active, november):
            sheet.append(["Booking ID", "결제금액", "Partner Remittance"])
            sheet.append(["A01", 125, 99])
        book.save(original)
        _, payouts = self.inputs("", "booking_id,settled_amount,currency\nA01,99,USD\n")
        result = self.run_cli(original, payouts)
        self.assertEqual(result.returncode, 3, result.stderr)
        inspection = json.loads(result.stdout)
        candidates = inspection["sources"]["reservation"]["candidates"]
        self.assertEqual([item["sheet"] for item in candidates], ["October", "November"])
        proposed = candidates[1]["fields"]["amount"]
        self.assertIsNone(proposed["selected"])
        self.assertIn("Partner Remittance", [option["column"] for option in proposed["options"]])
        self.assertFalse(self.output.exists())
        result = self.run_cli(original, payouts, "--reservation-sheet", "November",
                              "--reservation-amount-column", "Partner Remittance", "--reservation-currency", "USD")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(json.loads(result.stdout)["matched"], 1)


if __name__ == "__main__":
    unittest.main()
