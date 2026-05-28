import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import CellIsRule
from datetime import datetime, timedelta

wb = openpyxl.Workbook()

# ── Color Palette ──
DARK_BLUE = "1B2A4A"
MED_BLUE = "2E4057"
ACCENT_BLUE = "3B82F6"
LIGHT_BLUE = "DBEAFE"
WHITE = "FFFFFF"
LIGHT_GRAY = "F8FAFC"
MID_GRAY = "E2E8F0"
GREEN = "22C55E"
YELLOW = "F59E0B"
RED = "EF4444"
ORANGE = "F97316"
PURPLE = "8B5CF6"

header_font = Font(name="Calibri", bold=True, color=WHITE, size=11)
header_fill = PatternFill(start_color=DARK_BLUE, end_color=DARK_BLUE, fill_type="solid")
sub_header_fill = PatternFill(start_color=MED_BLUE, end_color=MED_BLUE, fill_type="solid")
accent_fill = PatternFill(start_color=LIGHT_BLUE, end_color=LIGHT_BLUE, fill_type="solid")
data_font = Font(name="Calibri", size=10)
thin_border = Border(
    left=Side(style="thin", color=MID_GRAY),
    right=Side(style="thin", color=MID_GRAY),
    top=Side(style="thin", color=MID_GRAY),
    bottom=Side(style="thin", color=MID_GRAY),
)
center_align = Alignment(horizontal="center", vertical="center", wrap_text=True)
left_align = Alignment(horizontal="left", vertical="center", wrap_text=True)

interns = ["Hemant", "Kavya", "Ayushi", "Somya", "Mukund"]

def style_header_row(ws, row, max_col, fill=None):
    f = fill or header_fill
    for col in range(1, max_col + 1):
        cell = ws.cell(row=row, column=col)
        cell.font = header_font
        cell.fill = f
        cell.alignment = center_align
        cell.border = thin_border

def style_data_area(ws, start_row, end_row, max_col):
    for r in range(start_row, end_row + 1):
        for c in range(1, max_col + 1):
            cell = ws.cell(row=r, column=c)
            cell.font = data_font
            cell.alignment = center_align if c != 3 else left_align
            cell.border = thin_border
            if r % 2 == 0:
                cell.fill = PatternFill(start_color=LIGHT_GRAY, end_color=LIGHT_GRAY, fill_type="solid")

# ═══════════════════════════════════════════
# SHEET 1: TASK TRACKER
# ═══════════════════════════════════════════
ws1 = wb.active
ws1.title = "Task Tracker"
ws1.sheet_properties.tabColor = ACCENT_BLUE

# Title row
ws1.merge_cells("A1:AB1")
title_cell = ws1["A1"]
title_cell.value = "📋 INTERN TASK TRACKER — BUSINESS AGGREGATOR PLATFORM"
title_cell.font = Font(name="Calibri", bold=True, color=WHITE, size=14)
title_cell.fill = PatternFill(start_color=DARK_BLUE, end_color=DARK_BLUE, fill_type="solid")
title_cell.alignment = Alignment(horizontal="center", vertical="center")

# Section headers (row 2)
sections = [
    ("A2:E2", "📌 TASK INFORMATION", DARK_BLUE),
    ("F2:I2", "👤 ASSIGNMENT & ROLES", MED_BLUE),
    ("J2:P2", "📅 TIMELINE & SCHEDULING", DARK_BLUE),
    ("Q2:T2", "📊 STATUS & PROGRESS", MED_BLUE),
    ("U2:X2", "✅ QUALITY & REVIEW", DARK_BLUE),
    ("Y2:AB2", "🎯 PERFORMANCE & LEARNING", MED_BLUE),
]
for rng, label, color in sections:
    ws1.merge_cells(rng)
    cell = ws1[rng.split(":")[0]]
    cell.value = label
    cell.font = Font(name="Calibri", bold=True, color=WHITE, size=10)
    cell.fill = PatternFill(start_color=color, end_color=color, fill_type="solid")
    cell.alignment = Alignment(horizontal="center", vertical="center")

# Column headers (row 3)
columns = [
    "Task ID", "Task Title", "Task Description", "Task Type", "Module / Component",
    "Assigned To", "Role", "Assigned By", "Mentor / Reviewer",
    "Date Assigned", "Expected Start Date", "Target Completion Date",
    "Actual Start Date", "Actual Completion Date", "Estimated Hours", "Actual Hours Spent",
    "Status", "Priority", "% Completion", "Blockers / Dependencies",
    "Review Status", "Review Date", "Review Comments", "Rework Count",
    "Difficulty Level", "Skills Demonstrated", "Rating (1-5)", "Remarks / Notes",
]
for i, col_name in enumerate(columns, 1):
    ws1.cell(row=3, column=i, value=col_name)
style_header_row(ws1, 3, len(columns))

# Column widths
widths = [12, 25, 40, 15, 20, 16, 18, 16, 18, 14, 16, 18, 14, 16, 14, 16, 14, 12, 14, 30, 14, 14, 30, 12, 14, 25, 12, 30]
for i, w in enumerate(widths, 1):
    ws1.column_dimensions[get_column_letter(i)].width = w

# Data validation dropdowns
dv_task_type = DataValidation(type="list", formula1='"Feature,Bug Fix,Research,Documentation,Testing,Analysis,Design,Deployment"', allow_blank=True)
dv_task_type.prompt = "Select task type"
ws1.add_data_validation(dv_task_type)
dv_task_type.add(f"D4:D100")

dv_assigned = DataValidation(type="list", formula1=f'"{ ",".join(interns) }"', allow_blank=True)
ws1.add_data_validation(dv_assigned)
dv_assigned.add("F4:F100")

dv_role = DataValidation(type="list", formula1='"Business Analyst,Developer,Tester,Designer,DevOps"', allow_blank=True)
ws1.add_data_validation(dv_role)
dv_role.add("G4:G100")

dv_status = DataValidation(type="list", formula1='"Not Started,In Progress,On Hold,Under Review,Rework,Completed"', allow_blank=True)
ws1.add_data_validation(dv_status)
dv_status.add("Q4:Q100")

dv_priority = DataValidation(type="list", formula1='"Critical,High,Medium,Low"', allow_blank=True)
ws1.add_data_validation(dv_priority)
dv_priority.add("R4:R100")

dv_review = DataValidation(type="list", formula1='"Pending Review,Approved,Rejected,Changes Requested"', allow_blank=True)
ws1.add_data_validation(dv_review)
dv_review.add("U4:U100")

dv_diff = DataValidation(type="list", formula1='"Easy,Medium,Hard,Complex"', allow_blank=True)
ws1.add_data_validation(dv_diff)
dv_diff.add("Y4:Y100")

dv_rating = DataValidation(type="list", formula1='"1,2,3,4,5"', allow_blank=True)
ws1.add_data_validation(dv_rating)
dv_rating.add("AA4:AA100")

# Conditional formatting for Status
green_fill = PatternFill(start_color="DCFCE7", end_color="DCFCE7", fill_type="solid")
yellow_fill = PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid")
red_fill = PatternFill(start_color="FEE2E2", end_color="FEE2E2", fill_type="solid")
orange_fill = PatternFill(start_color="FFEDD5", end_color="FFEDD5", fill_type="solid")
blue_fill = PatternFill(start_color="DBEAFE", end_color="DBEAFE", fill_type="solid")
gray_fill = PatternFill(start_color="F1F5F9", end_color="F1F5F9", fill_type="solid")

ws1.conditional_formatting.add("Q4:Q100", CellIsRule(operator="equal", formula=['"Completed"'], fill=green_fill))
ws1.conditional_formatting.add("Q4:Q100", CellIsRule(operator="equal", formula=['"In Progress"'], fill=blue_fill))
ws1.conditional_formatting.add("Q4:Q100", CellIsRule(operator="equal", formula=['"On Hold"'], fill=yellow_fill))
ws1.conditional_formatting.add("Q4:Q100", CellIsRule(operator="equal", formula=['"Rework"'], fill=red_fill))
ws1.conditional_formatting.add("Q4:Q100", CellIsRule(operator="equal", formula=['"Under Review"'], fill=orange_fill))
ws1.conditional_formatting.add("Q4:Q100", CellIsRule(operator="equal", formula=['"Not Started"'], fill=gray_fill))

ws1.conditional_formatting.add("R4:R100", CellIsRule(operator="equal", formula=['"Critical"'], fill=red_fill))
ws1.conditional_formatting.add("R4:R100", CellIsRule(operator="equal", formula=['"High"'], fill=orange_fill))
ws1.conditional_formatting.add("R4:R100", CellIsRule(operator="equal", formula=['"Medium"'], fill=yellow_fill))
ws1.conditional_formatting.add("R4:R100", CellIsRule(operator="equal", formula=['"Low"'], fill=green_fill))

# Style empty data rows
style_data_area(ws1, 4, 30, len(columns))

# Freeze panes
ws1.freeze_panes = "C4"
ws1.auto_filter.ref = f"A3:AB100"

# ═══════════════════════════════════════════
# SHEET 2: DAILY ACTIVITY LOG
# ═══════════════════════════════════════════
ws2 = wb.create_sheet("Daily Activity Log")
ws2.sheet_properties.tabColor = "22C55E"

ws2.merge_cells("A1:L1")
t2 = ws2["A1"]
t2.value = "📅 DAILY ACTIVITY LOG — DATE-WISE INTERN TRACKER"
t2.font = Font(name="Calibri", bold=True, color=WHITE, size=14)
t2.fill = PatternFill(start_color=DARK_BLUE, end_color=DARK_BLUE, fill_type="solid")
t2.alignment = Alignment(horizontal="center", vertical="center")

daily_cols = [
    "Date", "Day", "Intern Name", "Role", "Task ID (Ref)",
    "Task Title / Activity", "Hours Worked", "Status",
    "Work Summary", "Blockers Faced", "Next Day Plan", "Supervisor Remarks",
]
for i, col_name in enumerate(daily_cols, 1):
    ws2.cell(row=2, column=i, value=col_name)
style_header_row(ws2, 2, len(daily_cols))

daily_widths = [14, 12, 16, 18, 14, 30, 14, 14, 40, 30, 30, 30]
for i, w in enumerate(daily_widths, 1):
    ws2.column_dimensions[get_column_letter(i)].width = w

# Pre-fill dates for 30 days × 5 interns
start_date = datetime(2025, 5, 26)
row = 3
for day_offset in range(30):
    current_date = start_date + timedelta(days=day_offset)
    if current_date.weekday() >= 5:  # skip weekends
        continue
    for intern in interns:
        ws2.cell(row=row, column=1, value=current_date.strftime("%Y-%m-%d"))
        ws2.cell(row=row, column=2, value=current_date.strftime("%A"))
        ws2.cell(row=row, column=3, value=intern)
        row += 1

# Dropdowns for daily log
dv_d_intern = DataValidation(type="list", formula1=f'"{ ",".join(interns) }"', allow_blank=True)
ws2.add_data_validation(dv_d_intern)
dv_d_intern.add(f"C3:C500")

dv_d_role = DataValidation(type="list", formula1='"Business Analyst,Developer,Tester,Designer,DevOps"', allow_blank=True)
ws2.add_data_validation(dv_d_role)
dv_d_role.add("D3:D500")

dv_d_status = DataValidation(type="list", formula1='"Completed,In Progress,Blocked,Carried Forward"', allow_blank=True)
ws2.add_data_validation(dv_d_status)
dv_d_status.add("H3:H500")

ws2.conditional_formatting.add("H3:H500", CellIsRule(operator="equal", formula=['"Completed"'], fill=green_fill))
ws2.conditional_formatting.add("H3:H500", CellIsRule(operator="equal", formula=['"In Progress"'], fill=blue_fill))
ws2.conditional_formatting.add("H3:H500", CellIsRule(operator="equal", formula=['"Blocked"'], fill=red_fill))
ws2.conditional_formatting.add("H3:H500", CellIsRule(operator="equal", formula=['"Carried Forward"'], fill=yellow_fill))

style_data_area(ws2, 3, row - 1, len(daily_cols))
ws2.freeze_panes = "D3"
ws2.auto_filter.ref = f"A2:L500"

# ═══════════════════════════════════════════
# SHEET 3: DASHBOARD
# ═══════════════════════════════════════════
ws3 = wb.create_sheet("Dashboard")
ws3.sheet_properties.tabColor = "8B5CF6"

ws3.merge_cells("A1:G1")
t3 = ws3["A1"]
t3.value = "📊 DASHBOARD — PERFORMANCE OVERVIEW"
t3.font = Font(name="Calibri", bold=True, color=WHITE, size=14)
t3.fill = PatternFill(start_color=DARK_BLUE, end_color=DARK_BLUE, fill_type="solid")
t3.alignment = Alignment(horizontal="center", vertical="center")

# Summary by Intern
ws3.cell(row=3, column=1, value="INTERN SUMMARY")
ws3.cell(row=3, column=1).font = Font(name="Calibri", bold=True, size=12, color=DARK_BLUE)

sum_headers = ["Intern Name", "Total Tasks", "Completed", "In Progress", "On Hold / Blocked", "Avg Rating", "Total Hours"]
for i, h in enumerate(sum_headers, 1):
    ws3.cell(row=4, column=i, value=h)
style_header_row(ws3, 4, len(sum_headers))

for idx, intern in enumerate(interns):
    r = 5 + idx
    ws3.cell(row=r, column=1, value=intern)
    # COUNTIF formulas referencing Task Tracker
    ws3.cell(row=r, column=2, value=f"=COUNTIF('Task Tracker'!F:F,A{r})")
    ws3.cell(row=r, column=3, value=f"=COUNTIFS('Task Tracker'!F:F,A{r},'Task Tracker'!Q:Q,\"Completed\")")
    ws3.cell(row=r, column=4, value=f"=COUNTIFS('Task Tracker'!F:F,A{r},'Task Tracker'!Q:Q,\"In Progress\")")
    ws3.cell(row=r, column=5, value=f"=COUNTIFS('Task Tracker'!F:F,A{r},'Task Tracker'!Q:Q,\"On Hold\")+COUNTIFS('Task Tracker'!F:F,A{r},'Task Tracker'!Q:Q,\"Rework\")")
    ws3.cell(row=r, column=6, value=f"=IFERROR(AVERAGEIF('Task Tracker'!F:F,A{r},'Task Tracker'!AA:AA),\"-\")")
    ws3.cell(row=r, column=7, value=f"=SUMIF('Task Tracker'!F:F,A{r},'Task Tracker'!P:P)")

style_data_area(ws3, 5, 5 + len(interns) - 1, len(sum_headers))

# Status Distribution
sr = 5 + len(interns) + 2
ws3.cell(row=sr, column=1, value="STATUS DISTRIBUTION")
ws3.cell(row=sr, column=1).font = Font(name="Calibri", bold=True, size=12, color=DARK_BLUE)

statuses = ["Not Started", "In Progress", "On Hold", "Under Review", "Rework", "Completed"]
stat_headers = ["Status", "Count", "% of Total"]
for i, h in enumerate(stat_headers, 1):
    ws3.cell(row=sr + 1, column=i, value=h)
style_header_row(ws3, sr + 1, len(stat_headers))

for i, status in enumerate(statuses):
    r = sr + 2 + i
    ws3.cell(row=r, column=1, value=status)
    ws3.cell(row=r, column=2, value=f"=COUNTIF('Task Tracker'!Q:Q,A{r})")
    ws3.cell(row=r, column=3, value=f'=IFERROR(B{r}/SUM(B{sr+2}:B{sr+2+len(statuses)-1})*100,0)')
    ws3.cell(row=r, column=3).number_format = '0.0"%"'

style_data_area(ws3, sr + 2, sr + 2 + len(statuses) - 1, 3)

# Priority Distribution
pr = sr + 2 + len(statuses) + 2
ws3.cell(row=pr, column=1, value="PRIORITY DISTRIBUTION")
ws3.cell(row=pr, column=1).font = Font(name="Calibri", bold=True, size=12, color=DARK_BLUE)

priorities = ["Critical", "High", "Medium", "Low"]
for i, h in enumerate(["Priority", "Count"], 1):
    ws3.cell(row=pr + 1, column=i, value=h)
style_header_row(ws3, pr + 1, 2)

for i, p in enumerate(priorities):
    r = pr + 2 + i
    ws3.cell(row=r, column=1, value=p)
    ws3.cell(row=r, column=2, value=f"=COUNTIF('Task Tracker'!R:R,A{r})")

style_data_area(ws3, pr + 2, pr + 2 + len(priorities) - 1, 2)

# Column widths for dashboard
for i, w in enumerate([20, 14, 14, 14, 18, 14, 14], 1):
    ws3.column_dimensions[get_column_letter(i)].width = w

ws3.freeze_panes = "A2"

# ═══════════════════════════════════════════
# SHEET 4: WEEKLY SUMMARY
# ═══════════════════════════════════════════
ws4 = wb.create_sheet("Weekly Summary")
ws4.sheet_properties.tabColor = "F59E0B"

ws4.merge_cells("A1:I1")
t4 = ws4["A1"]
t4.value = "📆 WEEKLY SUMMARY — INTERN PERFORMANCE"
t4.font = Font(name="Calibri", bold=True, color=WHITE, size=14)
t4.fill = PatternFill(start_color=DARK_BLUE, end_color=DARK_BLUE, fill_type="solid")
t4.alignment = Alignment(horizontal="center", vertical="center")

wk_cols = ["Week #", "Week Start", "Week End", "Intern Name", "Tasks Assigned", "Tasks Completed", "Hours Logged", "Key Accomplishments", "Areas of Improvement"]
for i, h in enumerate(wk_cols, 1):
    ws4.cell(row=2, column=i, value=h)
style_header_row(ws4, 2, len(wk_cols))

wk_widths = [10, 14, 14, 16, 16, 16, 14, 40, 40]
for i, w in enumerate(wk_widths, 1):
    ws4.column_dimensions[get_column_letter(i)].width = w

dv_w_intern = DataValidation(type="list", formula1=f'"{ ",".join(interns) }"', allow_blank=True)
ws4.add_data_validation(dv_w_intern)
dv_w_intern.add("D3:D200")

style_data_area(ws4, 3, 30, len(wk_cols))
ws4.freeze_panes = "D3"

# ═══════════════════════════════════════════
# Save
# ═══════════════════════════════════════════
output_path = "/var/www/business_aggreartor_platform/Intern_Task_Tracker.xlsx"
wb.save(output_path)
print(f"✅ Excel file generated: {output_path}")
print(f"   Sheets: {wb.sheetnames}")
print(f"   Daily log pre-filled for {len(interns)} interns × 30 weekdays")
