"""
Structured Excel (.xlsx) & safe CSV formatting helpers for Operations and Ticket Audit Reports.
"""
import io
import math
from datetime import datetime
from typing import Any, Iterable, List, Optional, Sequence
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter


_HEADER_FILL = PatternFill(start_color='1D1D1F', end_color='1D1D1F', fill_type='solid')
_SUBHEADER_FILL = PatternFill(start_color='F5F5F7', end_color='F5F5F7', fill_type='solid')
_SECTION_FILL = PatternFill(start_color='EEF5FC', end_color='EEF5FC', fill_type='solid')
_ZEBRA_FILL = PatternFill(start_color='F8FAFC', end_color='F8FAFC', fill_type='solid')
_WHITE_FILL = PatternFill(start_color='FFFFFF', end_color='FFFFFF', fill_type='solid')

_THIN_SIDE = Side(border_style='thin', color='E5E7EB')
_CELL_BORDER = Border(left=_THIN_SIDE, right=_THIN_SIDE, top=_THIN_SIDE, bottom=_THIN_SIDE)

_FONT_BANNER = Font(name='Calibri', size=13, bold=True, color='FFFFFF')
_FONT_SUBTITLE = Font(name='Calibri', size=10, italic=False, color='52525B')
_FONT_SECTION = Font(name='Calibri', size=11, bold=True, color='0071E3')
_FONT_TH = Font(name='Calibri', size=10, bold=True, color='FFFFFF')
_FONT_TD = Font(name='Calibri', size=10, bold=False, color='1D1D1F')
_FONT_TD_BOLD = Font(name='Calibri', size=10, bold=True, color='1D1D1F')


def format_report_label(value: Any) -> str:
    if value is None or value == '':
        return '-'
    return str(value).replace('_', ' ').title()


def format_report_timestamp(value: Any) -> str:
    if not value:
        return '-'
    raw = str(value).strip()
    try:
        dt = datetime.fromisoformat(raw.replace('Z', '+00:00'))
        return dt.strftime('%Y-%m-%d %H:%M UTC')
    except Exception:
        return raw


def sanitize_csv_cell(value: Any) -> Any:
    """Neutralizes Excel CSV formula injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`)."""
    if value is None:
        return ''
    if isinstance(value, (int, float)):
        return value
    text = str(value)
    if text and text[0] in ('=', '+', '-', '@', '\t', '\r'):
        return "'" + text
    return text


def _apply_auto_widths(ws, min_width: int = 14, max_width: int = 56, extra_widths: Optional[dict] = None):
    extra_widths = extra_widths or {}
    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        longest = min_width
        for row_idx in range(3, ws.max_row + 1):
            val = ws.cell(row=row_idx, column=col_idx).value
            if val is None:
                continue
            lines = str(val).splitlines() or [str(val)]
            longest = max(longest, max(len(line) for line in lines) + 4)
        if col_idx in extra_widths:
            longest = max(longest, extra_widths[col_idx])
        ws.column_dimensions[col_letter].width = min(max_width, max(min_width, longest))


def _estimate_row_height(row_values: Sequence[Any], col_widths: Sequence[int]) -> float:
    max_lines = 1
    for val, width in zip(row_values, col_widths):
        if val is None:
            continue
        text = str(val)
        usable = max(12, width - 3)
        lines = 0
        for part in text.splitlines() or [text]:
            lines += max(1, math.ceil(len(part) / usable))
        max_lines = max(max_lines, lines)
    return max(21, min(140, max_lines * 15 + 6))


def _write_banner(ws, title: str, subtitle: str, span_cols: int):
    last_col = get_column_letter(max(1, span_cols))
    ws.merge_cells(f'A1:{last_col}1')
    ws.merge_cells(f'A2:{last_col}2')

    c1 = ws['A1']
    c1.value = sanitize_csv_cell(title)
    c1.font = _FONT_BANNER
    c1.fill = _HEADER_FILL
    c1.alignment = Alignment(horizontal='left', vertical='center', indent=1)
    ws.row_dimensions[1].height = 30

    c2 = ws['A2']
    c2.value = sanitize_csv_cell(subtitle)
    c2.font = _FONT_SUBTITLE
    c2.fill = _SUBHEADER_FILL
    c2.alignment = Alignment(horizontal='left', vertical='center', indent=1)
    ws.row_dimensions[2].height = 22
    ws.row_dimensions[3].height = 10


def _write_table_block(
    ws,
    start_row: int,
    headers: Sequence[str],
    rows: Iterable[Sequence[Any]],
    *,
    num_cols: Optional[set] = None,
    bold_first_col: bool = False,
    section_title: Optional[str] = None,
    freeze_header: bool = False,
    auto_filter: bool = False,
) -> int:
    num_cols = num_cols or set()
    row_cursor = start_row

    if section_title:
        last_col = get_column_letter(len(headers))
        ws.merge_cells(f'A{row_cursor}:{last_col}{row_cursor}')
        sec_cell = ws.cell(row=row_cursor, column=1, value=section_title)
        sec_cell.font = _FONT_SECTION
        sec_cell.fill = _SECTION_FILL
        sec_cell.alignment = Alignment(horizontal='left', vertical='center', indent=1)
        for col_i in range(1, len(headers) + 1):
            ws.cell(row=row_cursor, column=col_i).border = _CELL_BORDER
            ws.cell(row=row_cursor, column=col_i).fill = _SECTION_FILL
        ws.row_dimensions[row_cursor].height = 24
        row_cursor += 1

    header_row_idx = row_cursor
    for col_i, h in enumerate(headers, start=1):
        cell = ws.cell(row=header_row_idx, column=col_i, value=h)
        cell.font = _FONT_TH
        cell.fill = _HEADER_FILL
        cell.border = _CELL_BORDER
        cell.alignment = Alignment(
            horizontal='right' if col_i in num_cols else 'left',
            vertical='center',
            wrap_text=True,
        )
    ws.row_dimensions[header_row_idx].height = 24
    row_cursor += 1

    rows_list = list(rows)
    if freeze_header:
        ws.freeze_panes = f'A{row_cursor}'
    if auto_filter and rows_list:
        ws.auto_filter.ref = f'A{header_row_idx}:{get_column_letter(len(headers))}{header_row_idx + len(rows_list)}'

    approx_widths = [max(16, len(str(h)) + 6) for h in headers]
    for r_idx, row_vals in enumerate(rows_list):
        fill = _ZEBRA_FILL if r_idx % 2 == 1 else _WHITE_FILL
        for col_i, val in enumerate(row_vals, start=1):
            safe_val = val if val == '-' else sanitize_csv_cell(val)
            cell = ws.cell(row=row_cursor, column=col_i, value=safe_val)
            cell.font = _FONT_TD_BOLD if (bold_first_col and col_i == 1) else _FONT_TD
            cell.fill = fill
            cell.border = _CELL_BORDER
            cell.alignment = Alignment(
                horizontal='right' if col_i in num_cols else 'left',
                vertical='top',
                wrap_text=True,
            )
        ws.row_dimensions[row_cursor].height = _estimate_row_height(row_vals, approx_widths)
        row_cursor += 1

    return row_cursor


def build_operations_xlsx(bundle: dict) -> bytes:
    wb = Workbook()
    org = bundle.get('organization_name', 'WAPOL Operations')
    generated = format_report_timestamp(bundle.get('generated_at'))
    days = bundle.get('time_window_days', 30)
    summary = bundle.get('summary', {})
    overview = bundle.get('overview', {})

    # Sheet 1: Executive Summary
    ws_sum = wb.active
    ws_sum.title = 'Executive Summary'
    ws_sum.views.sheetView[0].showGridLines = True
    _write_banner(
        ws_sum,
        f'WAPOL Operations & Maintenance Report — {org}',
        f'Generated: {generated}   |   Reporting Window: Last {days} Days',
        span_cols=2,
    )

    kpi_rows = [
        ['Total Work Orders (All Time)', summary.get('total_tickets', 0)],
        ['Open Work Orders', summary.get('open_tickets', 0)],
        ['Assigned Work Orders', summary.get('assigned_tickets', 0)],
        ['In Progress Work Orders', summary.get('in_progress_tickets', 0)],
        ['Resolved / Closed Work Orders', summary.get('resolved_tickets', 0)],
        ['Overdue Work Orders (>48h Backlog)', summary.get('overdue_tickets', 0)],
        ['Pending Fault Reports', summary.get('pending_reports_count', 0)],
        ['Operational Machines', summary.get('operational_machines_count', 0)],
        ['Active Technicians', summary.get('active_technicians_count', 0)],
        [f'Work Orders in Last {days} Days', overview.get('total_tickets', 0)],
        ['Average Resolution Time (Hours)', overview.get('avg_resolution_time_hours', 0)],
    ]
    next_row = _write_table_block(
        ws_sum,
        4,
        ['Key Metric', 'Value'],
        kpi_rows,
        num_cols={2},
        bold_first_col=True,
        section_title='Executive Operational Summary',
    )

    cat_rows = [
        [format_report_label(k), v]
        for k, v in (overview.get('tickets_by_category') or {}).items()
    ] or [['No categorized work orders in reporting window', 0]]
    next_row = _write_table_block(
        ws_sum,
        next_row + 1,
        ['Maintenance Category', 'Work Order Count'],
        cat_rows,
        num_cols={2},
        section_title='Work Orders by Category',
    )

    pri_rows = [
        [format_report_label(k), v]
        for k, v in (overview.get('tickets_by_priority') or {}).items()
    ] or [['No priority records in reporting window', 0]]
    _write_table_block(
        ws_sum,
        next_row + 1,
        ['Priority Severity', 'Work Order Count'],
        pri_rows,
        num_cols={2},
        section_title='Work Orders by Priority',
    )
    _apply_auto_widths(ws_sum, min_width=24, max_width=52, extra_widths={1: 40, 2: 20})

    # Sheet 2: Work Orders
    ws_tickets = wb.create_sheet('Work Orders')
    ws_tickets.views.sheetView[0].showGridLines = True
    _write_banner(
        ws_tickets,
        f'Maintenance Work Orders — {org}',
        f'Generated: {generated}   |   {len(bundle.get("tickets", []))} Recent Work Orders',
        span_cols=8,
    )
    ticket_rows = [
        [
            t.get('ticket_number', '-'),
            t.get('title', '-'),
            t.get('machine', '-'),
            format_report_label(t.get('category')),
            format_report_label(t.get('priority')),
            format_report_label(t.get('status')),
            t.get('assignee', 'Unassigned'),
            format_report_timestamp(t.get('created_at')),
        ]
        for t in bundle.get('tickets', [])
    ] or [['-', 'No work orders recorded yet.', '-', '-', '-', '-', '-', '-']]
    _write_table_block(
        ws_tickets,
        4,
        ['Ticket #', 'Work Order Summary', 'Machine Asset', 'Category', 'Priority', 'Status', 'Assignee', 'Logged Date (UTC)'],
        ticket_rows,
        bold_first_col=True,
        freeze_header=True,
        auto_filter=True,
    )
    _apply_auto_widths(ws_tickets, min_width=14, max_width=44, extra_widths={1: 16, 2: 36, 8: 20})

    # Sheet 3: Technician Roster
    ws_tech = wb.create_sheet('Technician Roster')
    ws_tech.views.sheetView[0].showGridLines = True
    _write_banner(
        ws_tech,
        f'Technician Roster & Workload — {org}',
        f'Generated: {generated}   |   {len(bundle.get("technicians", []))} Technicians',
        span_cols=6,
    )
    tech_rows = [
        [
            tech.get('name', '-'),
            tech.get('employee_code', '-'),
            format_report_label(tech.get('availability')),
            tech.get('service_area', '-'),
            tech.get('active_tickets', 0),
            tech.get('status_note') or '-',
        ]
        for tech in bundle.get('technicians', [])
    ] or [['No technicians registered in workspace.', '-', '-', '-', 0, '-']]
    _write_table_block(
        ws_tech,
        4,
        ['Technician Name', 'Employee Code', 'Availability', 'Service Area', 'Active Queue', 'Status Note'],
        tech_rows,
        num_cols={5},
        bold_first_col=True,
        freeze_header=True,
        auto_filter=True,
    )
    _apply_auto_widths(ws_tech, min_width=15, max_width=44, extra_widths={1: 24, 6: 36})

    output = io.BytesIO()
    wb.save(output)
    return output.getvalue()


def build_ticket_audit_xlsx(bundle: dict) -> bytes:
    wb = Workbook()
    t = bundle.get('ticket', {})
    m = bundle.get('machine') or {}
    metrics = bundle.get('metrics', {})
    fr = bundle.get('fault_report') or {}
    generated = format_report_timestamp(bundle.get('generated_at'))
    gen_by = bundle.get('generated_by', {})

    # Sheet 1: Audit Dossier
    ws_sum = wb.active
    ws_sum.title = 'Audit Dossier'
    ws_sum.views.sheetView[0].showGridLines = True
    _write_banner(
        ws_sum,
        f'Work Order Audit Report — {t.get("ticket_number", "-")}',
        f'{bundle.get("organization_name", "WAPOL")}   |   Generated: {generated} by {gen_by.get("name", "Operator")}',
        span_cols=2,
    )

    skills_display = ', '.join(t.get('assigned_technician_skills') or []) or 'General'
    checklist = '\n'.join(f'• {item}' for item in (fr.get('recommended_checklist') or [])) or '-'
    summary_rows = [
        ['Ticket Number', t.get('ticket_number', '-')],
        ['Work Order Title', t.get('title', '-')],
        ['Current Status', format_report_label(t.get('status'))],
        ['Priority', format_report_label(t.get('priority'))],
        ['Maintenance Category', format_report_label(t.get('category'))],
        ['Machine Asset', m.get('name', '-')],
        ['Machine Type & Location', f'{m.get("machine_type", "-")}  |  {m.get("location", "-")}'],
        ['Serial / Model Number', f'{m.get("serial_number") or "-"} / {m.get("model_number") or "-"}'],
        ['Created By', f'{t.get("created_by_name", "-")} ({format_report_label(t.get("created_by_role"))})'],
        ['Assigned Technician', t.get('assigned_technician_name') or 'Unassigned'],
        ['Technician Code & Area', f'{t.get("assigned_technician_code") or "-"}  |  {t.get("assigned_technician_area") or "-"}'],
        ['Technician Skills', skills_display],
        ['Created At (UTC)', format_report_timestamp(t.get('created_at'))],
        ['Assigned At (UTC)', format_report_timestamp(t.get('assigned_at'))],
        ['Started At (UTC)', format_report_timestamp(t.get('started_at'))],
        ['Resolved At (UTC)', format_report_timestamp(t.get('resolved_at'))],
        ['Closed At (UTC)', format_report_timestamp(t.get('closed_at'))],
        ['Dispatch Response Time (Hours)', metrics.get('response_time_hours') if metrics.get('response_time_hours') is not None else '-'],
        ['Active Work Time (Hours)', metrics.get('active_work_hours') if metrics.get('active_work_hours') is not None else '-'],
        ['Total Turnaround Time (Hours)', metrics.get('total_turnaround_hours') if metrics.get('total_turnaround_hours') is not None else '-'],
        ['Origin Fault Report', f'FR-{fr.get("id")} by {fr.get("reported_by_name", "-")}' if fr else '-'],
        ['Evidence Files Attached', len(fr.get('evidence_images') or [])],
        ['Fault Description', t.get('description') or fr.get('raw_text') or '-'],
        ['Resolution / Verification Summary', t.get('resolution_note') or '-'],
        ['Inspection Checklist', checklist],
    ]
    _write_table_block(
        ws_sum,
        4,
        ['Audit Field', 'Recorded Value'],
        summary_rows,
        bold_first_col=True,
        section_title='Work Order Specification, SLA & Verification',
    )
    _apply_auto_widths(ws_sum, min_width=24, max_width=68, extra_widths={1: 32, 2: 64})

    # Sheet 2: Lifecycle Events
    ws_ev = wb.create_sheet('Lifecycle Events')
    ws_ev.views.sheetView[0].showGridLines = True
    _write_banner(
        ws_ev,
        f'Ticket Lifecycle Events — {t.get("ticket_number", "-")}',
        f'{len(bundle.get("events", []))} Immutable Workflow & Note Events',
        span_cols=7,
    )
    event_rows = [
        [
            format_report_timestamp(ev.get('timestamp')),
            ev.get('event_type_label') or format_report_label(ev.get('event_type')),
            ev.get('actor_name', 'System'),
            format_report_label(ev.get('actor_role')),
            format_report_label(ev.get('from_status')),
            format_report_label(ev.get('to_status')),
            ev.get('note') or '-',
        ]
        for ev in bundle.get('events', [])
    ] or [['-', 'No lifecycle events recorded', '-', '-', '-', '-', '-']]
    _write_table_block(
        ws_ev,
        4,
        ['Timestamp (UTC)', 'Event Type', 'Actor', 'Role', 'From Status', 'To Status', 'Notes & Details'],
        event_rows,
        bold_first_col=True,
        freeze_header=True,
        auto_filter=True,
    )
    _apply_auto_widths(ws_ev, min_width=14, max_width=54, extra_widths={1: 20, 7: 48})

    # Sheet 3: System Audit Trail
    ws_logs = wb.create_sheet('System Audit Trail')
    ws_logs.views.sheetView[0].showGridLines = True
    _write_banner(
        ws_logs,
        f'System Audit Trail — {t.get("ticket_number", "-")}',
        f'{len(bundle.get("activity_logs", []))} Company Activity Log Records',
        span_cols=6,
    )
    log_rows = [
        [
            format_report_timestamp(log.get('timestamp')),
            format_report_label(log.get('action')),
            log.get('actor_name', 'System'),
            format_report_label(log.get('actor_role')),
            f'{log.get("target_type") or "-"} #{log.get("target_id") or "-"}',
            log.get('description') or '-',
        ]
        for log in bundle.get('activity_logs', [])
    ] or [['-', 'No system audit records found', '-', '-', '-', '-']]
    _write_table_block(
        ws_logs,
        4,
        ['Timestamp (UTC)', 'Action', 'Actor', 'Role', 'Target', 'Audit Description'],
        log_rows,
        bold_first_col=True,
        freeze_header=True,
        auto_filter=True,
    )
    _apply_auto_widths(ws_logs, min_width=14, max_width=58, extra_widths={1: 20, 6: 52})

    output = io.BytesIO()
    wb.save(output)
    return output.getvalue()
