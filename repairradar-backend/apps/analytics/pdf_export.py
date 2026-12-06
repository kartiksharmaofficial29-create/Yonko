"""
Pure-Python PDF 1.4 generator for WAPOL Audit Trail, Work Order Audit, and Operations Reports.
Produces multi-page, searchable vector PDFs with standard Type 1 fonts and zero external dependencies.
"""
import textwrap
import zlib
from typing import Any, Dict, List, Optional, Sequence, Tuple


PAGE_WIDTH = 595.0
PAGE_HEIGHT = 842.0
MARGIN_X = 36.0
CONTENT_WIDTH = PAGE_WIDTH - (MARGIN_X * 2)
FOOTER_Y = 30.0


def _sanitize_text(value: object) -> str:
    if value is None:
        return ''
    text = str(value)
    replacements = {
        '\u2014': '-',
        '\u2013': '-',
        '\u2018': "'",
        '\u2019': "'",
        '\u201c': '"',
        '\u201d': '"',
        '\u00b7': '-',
        '\u2022': '*',
        '\u2192': '->',
    }
    for src, dst in replacements.items():
        text = text.replace(src, dst)
    return text.encode('latin-1', errors='replace').decode('latin-1')


def _pdf_escape(value: object) -> str:
    cleaned = _sanitize_text(value)
    return cleaned.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')


def _wrap_text(value: object, max_chars: int) -> List[str]:
    text = _sanitize_text(value).strip()
    if not text:
        return ['-']
    lines: List[str] = []
    for paragraph in text.splitlines() or ['']:
        wrapped = textwrap.wrap(paragraph, width=max(8, max_chars), break_long_words=True)
        lines.extend(wrapped or [''])
    return lines or ['-']


def _fmt_ts(value: Optional[str]) -> str:
    if not value:
        return '-'
    return str(value).replace('T', ' ')[:19] + ' UTC'


def _fmt_label(value: Optional[str]) -> str:
    if not value:
        return '-'
    return str(value).replace('_', ' ').title()


def _rgb(r: int, g: int, b: int) -> str:
    return f"{r / 255:.3f} {g / 255:.3f} {b / 255:.3f}"


class _PdfBuilder:
    def __init__(self):
        self.pages: List[List[str]] = []
        self.current: List[str] = []

    def new_page(self):
        if self.current:
            self.pages.append(self.current)
        self.current = []

    def rect(self, x: float, y: float, w: float, h: float, fill_rgb=None, stroke_rgb=None, line_width: float = 0.6):
        cmds = ['q']
        if fill_rgb is not None:
            cmds.append(f"{_rgb(*fill_rgb)} rg")
        if stroke_rgb is not None:
            cmds.append(f"{_rgb(*stroke_rgb)} RG")
            cmds.append(f"{line_width:.2f} w")
        op = 'B' if (fill_rgb is not None and stroke_rgb is not None) else ('f' if fill_rgb is not None else 'S')
        cmds.append(f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re {op}")
        cmds.append('Q')
        self.current.append('\n'.join(cmds))

    def text(self, x: float, y: float, value: object, font: str = 'F1', size: float = 9.0, rgb=(26, 26, 26)):
        escaped = _pdf_escape(value)
        self.current.append(
            f"BT /{font} {size:.1f} Tf {_rgb(*rgb)} rg 1 0 0 1 {x:.2f} {y:.2f} Tm ({escaped}) Tj ET"
        )

    def text_right(self, right_x: float, y: float, value: object, font: str = 'F1', size: float = 9.0, rgb=(26, 26, 26)):
        s = _sanitize_text(value)
        char_w = size * (0.58 if font == 'F3' else 0.50)
        x = max(MARGIN_X, right_x - (len(s) * char_w))
        self.text(x, y, s, font=font, size=size, rgb=rgb)

    def finalize_bytes(self) -> bytes:
        if self.current:
            self.pages.append(self.current)
            self.current = []
        if not self.pages:
            self.pages.append([])

        total_pages = len(self.pages)
        for idx, page_cmds in enumerate(self.pages, start=1):
            footer_cmds = [
                f"q {_rgb(229, 231, 235)} RG 0.60 w {MARGIN_X:.2f} {FOOTER_Y + 12:.2f} m {PAGE_WIDTH - MARGIN_X:.2f} {FOOTER_Y + 12:.2f} l S Q",
                f"BT /F1 8.0 Tf {_rgb(115, 115, 115)} rg 1 0 0 1 {MARGIN_X:.2f} {FOOTER_Y:.2f} Tm ({_pdf_escape('WAPOL Industrial Maintenance Intelligence - Confidential Audit Report')}) Tj ET",
            ]
            page_label = f"Page {idx} of {total_pages}"
            est_w = len(page_label) * 4.2
            footer_cmds.append(
                f"BT /F1 8.0 Tf {_rgb(115, 115, 115)} rg 1 0 0 1 {PAGE_WIDTH - MARGIN_X - est_w:.2f} {FOOTER_Y:.2f} Tm ({_pdf_escape(page_label)}) Tj ET"
            )
            page_cmds.extend(footer_cmds)

        objects: List[bytes] = []
        page_obj_ids: List[int] = []
        next_id = 6
        page_stream_pairs: List[Tuple[int, int, bytes]] = []

        for page_cmds in self.pages:
            page_id = next_id
            stream_id = next_id + 1
            next_id += 2
            page_obj_ids.append(page_id)
            raw_stream = '\n'.join(page_cmds).encode('latin-1', errors='replace')
            compressed = zlib.compress(raw_stream)
            page_stream_pairs.append((page_id, stream_id, compressed))

        kids_str = ' '.join(f"{pid} 0 R" for pid in page_obj_ids)
        objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
        objects.append(f"<< /Type /Pages /Kids [{kids_str}] /Count {total_pages} >>".encode('ascii'))
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
        objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>")

        for _, stream_id, compressed in page_stream_pairs:
            page_dict = (
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {int(PAGE_WIDTH)} {int(PAGE_HEIGHT)}] "
                f"/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> "
                f"/Contents {stream_id} 0 R >>"
            ).encode('ascii')
            stream_obj = (
                f"<< /Length {len(compressed)} /Filter /FlateDecode >>\nstream\n".encode('ascii')
                + compressed
                + b"\nendstream"
            )
            objects.append(page_dict)
            objects.append(stream_obj)

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets: List[int] = [0]
        for idx, obj in enumerate(objects, start=1):
            offsets.append(len(out))
            out.extend(f"{idx} 0 obj\n".encode('ascii'))
            out.extend(obj)
            out.extend(b"\nendobj\n")

        xref_offset = len(out)
        out.extend(f"xref\n0 {len(objects) + 1}\n".encode('ascii'))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode('ascii'))

        out.extend(
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_offset}\n%%EOF\n".encode('ascii')
        )
        return bytes(out)


def _draw_brand_header(pdf: _PdfBuilder, title: str, subtitle: str, org_name: str, generated_at: str) -> float:
    header_h = 56.0
    header_y = PAGE_HEIGHT - 32.0 - header_h
    pdf.rect(MARGIN_X, header_y, CONTENT_WIDTH, header_h, fill_rgb=(33, 33, 33))
    pdf.rect(MARGIN_X, header_y, CONTENT_WIDTH, 3.0, fill_rgb=(28, 93, 67))
    pdf.text(MARGIN_X + 16, header_y + 34, 'WAPOL', font='F2', size=15.0, rgb=(255, 255, 255))
    pdf.text(MARGIN_X + 78, header_y + 35, f"|  {title}", font='F2', size=10.5, rgb=(229, 231, 235))
    pdf.text(MARGIN_X + 16, header_y + 15, subtitle, font='F1', size=8.5, rgb=(180, 186, 182))
    pdf.text_right(MARGIN_X + CONTENT_WIDTH - 14, header_y + 35, org_name, font='F2', size=9.0, rgb=(255, 255, 255))
    pdf.text_right(MARGIN_X + CONTENT_WIDTH - 14, header_y + 16, f"Generated: {generated_at}", font='F1', size=8.0, rgb=(180, 186, 182))
    return header_y - 14.0


def _ensure_space(
    pdf: _PdfBuilder,
    y: float,
    needed_h: float,
    cont_title: str,
    cont_subtitle: str,
    org_name: str,
    generated_at: str,
) -> float:
    if y - needed_h < FOOTER_Y + 26.0:
        pdf.new_page()
        return _draw_brand_header(
            pdf,
            title=cont_title,
            subtitle=cont_subtitle,
            org_name=org_name,
            generated_at=generated_at,
        )
    return y


def _draw_section_title(
    pdf: _PdfBuilder,
    y: float,
    section_title: str,
    cont_title: str,
    cont_subtitle: str,
    org_name: str,
    generated_at: str,
) -> float:
    y = _ensure_space(pdf, y, 56.0, cont_title, cont_subtitle, org_name, generated_at)
    pdf.text(MARGIN_X, y - 12.0, section_title.upper(), font='F2', size=9.0, rgb=(33, 33, 33))
    return y - 18.0


def _draw_table(
    pdf: _PdfBuilder,
    y: float,
    columns: Sequence[Tuple[str, float, float, int]],
    row_cells: Sequence[Sequence[Tuple[str, str, float, Tuple[int, int, int]]]],
    empty_message: str,
    cont_title: str,
    cont_subtitle: str,
    org_name: str,
    generated_at: str,
) -> float:
    def draw_header(top_y: float) -> float:
        hh = 22.0
        hy = top_y - hh
        pdf.rect(MARGIN_X, hy, CONTENT_WIDTH, hh, fill_rgb=(243, 244, 246), stroke_rgb=(229, 231, 235))
        for label, cx, _, _ in columns:
            pdf.text(cx + 6, hy + 7.5, label, font='F2', size=8.0, rgb=(55, 65, 81))
        return hy

    y = _ensure_space(pdf, y, 48.0, cont_title, cont_subtitle, org_name, generated_at)
    y = draw_header(y)

    if not row_cells:
        empty_h = 40.0
        ey = y - empty_h
        pdf.rect(MARGIN_X, ey, CONTENT_WIDTH, empty_h, fill_rgb=(255, 255, 255), stroke_rgb=(229, 231, 235))
        pdf.text(MARGIN_X + 14, ey + 16, empty_message, font='F1', size=8.5, rgb=(115, 115, 115))
        return ey - 14.0

    for idx, cells in enumerate(row_cells):
        wrapped_cols = [
            (_wrap_text(text, col[3]), font_name, font_size, color)
            for (text, font_name, font_size, color), col in zip(cells, columns)
        ]
        line_count = max((len(lines) for lines, _, _, _ in wrapped_cols), default=1)
        row_h = (line_count * 10.5) + 10.0

        if y - row_h < FOOTER_Y + 26.0:
            pdf.new_page()
            y = _draw_brand_header(
                pdf,
                title=cont_title,
                subtitle=cont_subtitle,
                org_name=org_name,
                generated_at=generated_at,
            )
            y = draw_header(y)

        ry = y - row_h
        fill = (255, 255, 255) if idx % 2 == 0 else (250, 250, 251)
        pdf.rect(MARGIN_X, ry, CONTENT_WIDTH, row_h, fill_rgb=fill, stroke_rgb=(235, 237, 240), line_width=0.4)

        for (lines, font_name, font_size, color), (_, cx, _, _) in zip(wrapped_cols, columns):
            text_y = y - 13.0
            for line_str in lines:
                pdf.text(cx + 6, text_y, line_str, font=font_name, size=font_size, rgb=color)
                text_y -= 10.5

        y = ry

    return y - 14.0


def build_audit_report_pdf(
    *,
    organization_name: str,
    generated_by: str,
    generated_at: str,
    filters_summary: Dict[str, str],
    records: Sequence[Dict[str, str]],
) -> bytes:
    """Build a multi-page WAPOL-branded PDF audit report from filtered ActivityLog records."""
    pdf = _PdfBuilder()
    pdf.new_page()

    subtitle = 'Chronological record of supervisor triage reviews, work orders, technician status & compliance events'
    y = _draw_brand_header(
        pdf,
        title='AUDIT TRAIL REPORT',
        subtitle=subtitle,
        org_name=organization_name,
        generated_at=generated_at,
    )

    meta_h = 54.0
    meta_y = y - meta_h
    pdf.rect(MARGIN_X, meta_y, CONTENT_WIDTH, meta_h, fill_rgb=(248, 248, 249), stroke_rgb=(229, 231, 235))
    pdf.text(MARGIN_X + 12, meta_y + 37, f"Exported By: {generated_by}", font='F1', size=8.5, rgb=(38, 38, 38))
    pdf.text(MARGIN_X + 12, meta_y + 22, f"Date Range: {filters_summary.get('date_range', 'All dates')}", font='F1', size=8.5, rgb=(82, 82, 82))
    pdf.text(
        MARGIN_X + 12,
        meta_y + 8,
        f"Filters: Action={filters_summary.get('action', 'All')}  |  Role={filters_summary.get('role', 'All')}  |  Search={filters_summary.get('search', 'None')}",
        font='F1',
        size=8.0,
        rgb=(115, 115, 115),
    )
    pdf.text_right(MARGIN_X + CONTENT_WIDTH - 12, meta_y + 35, f"Total Matching Records: {len(records)}", font='F2', size=9.5, rgb=(26, 26, 26))

    y = meta_y - 16.0

    columns = [
        ('Timestamp (UTC)', MARGIN_X, 92.0, 18),
        ('Actor & Role', MARGIN_X + 92.0, 108.0, 20),
        ('Action', MARGIN_X + 200.0, 86.0, 16),
        ('Event Description', MARGIN_X + 286.0, 172.0, 36),
        ('Related Record', MARGIN_X + 458.0, 65.0, 12),
    ]

    row_cells = []
    for row in records:
        actor_text = row.get('actor', 'System')
        if row.get('role'):
            actor_text = f"{actor_text} ({row['role']})"
        row_cells.append([
            (row.get('timestamp', ''), 'F3', 7.5, (107, 114, 128)),
            (actor_text, 'F1', 8.0, (26, 26, 26)),
            (row.get('action_label', ''), 'F2', 7.8, (28, 93, 67)),
            (row.get('description', ''), 'F1', 8.0, (38, 38, 38)),
            (row.get('reference', '-'), 'F3', 7.5, (82, 82, 82)),
        ])

    _draw_table(
        pdf,
        y,
        columns,
        row_cells,
        empty_message='No audit records matched the selected filters and date range.',
        cont_title='AUDIT TRAIL REPORT (CONT.)',
        cont_subtitle=subtitle,
        org_name=organization_name,
        generated_at=generated_at,
    )
    return pdf.finalize_bytes()


def build_ticket_audit_pdf(bundle: Dict[str, Any]) -> bytes:
    """Build a multi-page WAPOL-branded PDF audit report for a single work order."""
    ticket = bundle.get('ticket') or {}
    machine = bundle.get('machine') or {}
    metrics = bundle.get('metrics') or {}
    fault_report = bundle.get('fault_report') or {}
    events = bundle.get('events') or []
    activity_logs = bundle.get('activity_logs') or []

    org_name = bundle.get('organization_name') or 'WAPOL Operations'
    generated_at = _fmt_ts(bundle.get('generated_at'))
    gen_by = bundle.get('generated_by') or {}
    requested_by = f"{gen_by.get('name', 'Authorized Operator')} ({_fmt_label(gen_by.get('role', 'system'))})"
    ticket_num = ticket.get('ticket_number') or f"WO-{ticket.get('id', '')}"
    subtitle = f"Immutable work order compliance dossier for {ticket_num}"

    pdf = _PdfBuilder()
    pdf.new_page()
    y = _draw_brand_header(
        pdf,
        title=f"WORK ORDER AUDIT - {ticket_num}",
        subtitle=subtitle,
        org_name=org_name,
        generated_at=generated_at,
    )

    # Summary block
    summary_pairs = [
        ('Work Order', f"{ticket_num} - {ticket.get('title', '-')}"),
        ('Status / Priority', f"{_fmt_label(ticket.get('status'))}  |  Priority: {_fmt_label(ticket.get('priority'))}  |  Category: {_fmt_label(ticket.get('category'))}"),
        ('Machine Asset', f"{machine.get('name', '-')} ({machine.get('machine_type', '-')}) - {machine.get('location', '-')}"),
        ('Assigned Technician', f"{ticket.get('assigned_technician_name') or 'Unassigned'}  |  Created By: {ticket.get('created_by_name', '-')}"),
        ('Timeline (UTC)', f"Created: {_fmt_ts(ticket.get('created_at'))}  |  Assigned: {_fmt_ts(ticket.get('assigned_at'))}  |  Resolved: {_fmt_ts(ticket.get('resolved_at'))}"),
        ('Turnaround Metrics', f"Response: {metrics.get('response_time_hours') if metrics.get('response_time_hours') is not None else '-'}h  |  Active Work: {metrics.get('active_work_hours') if metrics.get('active_work_hours') is not None else '-'}h  |  Total: {metrics.get('total_turnaround_hours') if metrics.get('total_turnaround_hours') is not None else '-'}h"),
        ('Requested By', requested_by),
    ]
    desc_lines = _wrap_text(f"Fault Description: {ticket.get('description') or fault_report.get('raw_text') or '-'}", 92)
    res_lines = _wrap_text(f"Resolution Note: {ticket.get('resolution_note') or '-'}", 92) if ticket.get('resolution_note') else []

    box_h = (len(summary_pairs) * 14.0) + (len(desc_lines) * 11.0) + (len(res_lines) * 11.0) + 18.0
    box_y = y - box_h
    pdf.rect(MARGIN_X, box_y, CONTENT_WIDTH, box_h, fill_rgb=(248, 248, 249), stroke_rgb=(229, 231, 235))

    cur_y = y - 16.0
    for label, val in summary_pairs:
        pdf.text(MARGIN_X + 12, cur_y, f"{label}:", font='F2', size=8.2, rgb=(55, 65, 81))
        pdf.text(MARGIN_X + 112, cur_y, _wrap_text(val, 76)[0], font='F1', size=8.2, rgb=(26, 26, 26))
        cur_y -= 14.0
    for line in desc_lines:
        pdf.text(MARGIN_X + 12, cur_y, line, font='F1', size=8.0, rgb=(38, 38, 38))
        cur_y -= 11.0
    for line in res_lines:
        pdf.text(MARGIN_X + 12, cur_y, line, font='F1', size=8.0, rgb=(28, 93, 67))
        cur_y -= 11.0

    y = box_y - 14.0

    # Events table
    y = _draw_section_title(pdf, y, 'Work Order Timeline Events', f"WORK ORDER AUDIT - {ticket_num} (CONT.)", subtitle, org_name, generated_at)
    event_cols = [
        ('Timestamp (UTC)', MARGIN_X, 92.0, 18),
        ('Event', MARGIN_X + 92.0, 96.0, 18),
        ('Actor', MARGIN_X + 188.0, 96.0, 18),
        ('Transition', MARGIN_X + 284.0, 88.0, 16),
        ('Note', MARGIN_X + 372.0, 151.0, 30),
    ]
    event_rows = []
    for ev in events:
        transition = '-'
        if ev.get('from_status') or ev.get('to_status'):
            transition = f"{_fmt_label(ev.get('from_status'))} -> {_fmt_label(ev.get('to_status'))}"
        event_rows.append([
            (_fmt_ts(ev.get('timestamp')), 'F3', 7.4, (107, 114, 128)),
            (ev.get('event_type_label') or _fmt_label(ev.get('event_type')), 'F2', 7.8, (28, 93, 67)),
            (f"{ev.get('actor_name', 'System')} ({_fmt_label(ev.get('actor_role', 'system'))})", 'F1', 7.8, (26, 26, 26)),
            (transition, 'F1', 7.8, (55, 65, 81)),
            (ev.get('note') or '-', 'F1', 7.8, (38, 38, 38)),
        ])
    y = _draw_table(
        pdf,
        y,
        event_cols,
        event_rows,
        empty_message='No timeline events recorded for this work order.',
        cont_title=f"WORK ORDER AUDIT - {ticket_num} (CONT.)",
        cont_subtitle=subtitle,
        org_name=org_name,
        generated_at=generated_at,
    )

    # Activity logs table
    y = _draw_section_title(pdf, y, 'System Audit Log Trail', f"WORK ORDER AUDIT - {ticket_num} (CONT.)", subtitle, org_name, generated_at)
    log_cols = [
        ('Timestamp (UTC)', MARGIN_X, 92.0, 18),
        ('Action', MARGIN_X + 92.0, 92.0, 18),
        ('Actor', MARGIN_X + 184.0, 100.0, 19),
        ('Description', MARGIN_X + 284.0, 174.0, 35),
        ('Target', MARGIN_X + 458.0, 65.0, 12),
    ]
    log_rows = []
    for log in activity_logs:
        target = f"{log.get('target_type') or '-'}#{log.get('target_id') or '-'}"
        log_rows.append([
            (_fmt_ts(log.get('timestamp')), 'F3', 7.4, (107, 114, 128)),
            (_fmt_label(log.get('action')), 'F2', 7.8, (28, 93, 67)),
            (f"{log.get('actor_name', 'System')} ({_fmt_label(log.get('actor_role', 'system'))})", 'F1', 7.8, (26, 26, 26)),
            (log.get('description', ''), 'F1', 7.8, (38, 38, 38)),
            (target, 'F3', 7.4, (82, 82, 82)),
        ])
    _draw_table(
        pdf,
        y,
        log_cols,
        log_rows,
        empty_message='No system audit log entries recorded for this ticket.',
        cont_title=f"WORK ORDER AUDIT - {ticket_num} (CONT.)",
        cont_subtitle=subtitle,
        org_name=org_name,
        generated_at=generated_at,
    )
    return pdf.finalize_bytes()


def build_operations_report_pdf(bundle: Dict[str, Any]) -> bytes:
    """Build a multi-page WAPOL-branded PDF operations & analytics summary report."""
    org_name = bundle.get('organization_name') or 'WAPOL Operations'
    generated_at = _fmt_ts(bundle.get('generated_at'))
    days = bundle.get('time_window_days', 30)
    summary = bundle.get('summary') or {}
    overview = bundle.get('overview') or {}
    tickets = bundle.get('tickets') or []
    technicians = bundle.get('technicians') or []
    subtitle = f"Company maintenance operations & turnaround summary (Last {days} days)"

    pdf = _PdfBuilder()
    pdf.new_page()
    y = _draw_brand_header(
        pdf,
        title='OPERATIONS REPORT',
        subtitle=subtitle,
        org_name=org_name,
        generated_at=generated_at,
    )

    meta_h = 62.0
    meta_y = y - meta_h
    pdf.rect(MARGIN_X, meta_y, CONTENT_WIDTH, meta_h, fill_rgb=(248, 248, 249), stroke_rgb=(229, 231, 235))
    pdf.text(
        MARGIN_X + 12,
        meta_y + 44,
        f"Work Orders: Total {summary.get('total_tickets', 0)}  |  Open {summary.get('open_tickets', 0)}  |  In Progress {summary.get('in_progress_tickets', 0)}  |  Resolved {summary.get('resolved_tickets', 0)}  |  Overdue {summary.get('overdue_tickets', 0)}",
        font='F2',
        size=8.4,
        rgb=(26, 26, 26),
    )
    pdf.text(
        MARGIN_X + 12,
        meta_y + 27,
        f"Resources: Operational Machines {summary.get('operational_machines_count', 0)}  |  Active Technicians {summary.get('active_technicians_count', 0)}  |  Pending Fault Reports {summary.get('pending_reports_count', 0)}",
        font='F1',
        size=8.2,
        rgb=(55, 65, 81),
    )
    pdf.text(
        MARGIN_X + 12,
        meta_y + 10,
        f"Window ({days}d): {overview.get('total_tickets', 0)} tickets  |  Avg Resolution Time: {overview.get('avg_resolution_time_hours', 0)} hrs",
        font='F1',
        size=8.2,
        rgb=(82, 82, 82),
    )

    y = meta_y - 16.0

    y = _draw_section_title(pdf, y, 'Recent Work Orders', 'OPERATIONS REPORT (CONT.)', subtitle, org_name, generated_at)
    ticket_cols = [
        ('Ticket #', MARGIN_X, 82.0, 16),
        ('Title', MARGIN_X + 82.0, 140.0, 28),
        ('Machine', MARGIN_X + 222.0, 90.0, 18),
        ('Priority', MARGIN_X + 312.0, 58.0, 10),
        ('Status', MARGIN_X + 370.0, 68.0, 12),
        ('Assignee', MARGIN_X + 438.0, 85.0, 16),
    ]
    ticket_rows = [
        [
            (t.get('ticket_number', '-'), 'F3', 7.5, (55, 65, 81)),
            (t.get('title', '-'), 'F1', 7.8, (26, 26, 26)),
            (t.get('machine', '-'), 'F1', 7.8, (55, 65, 81)),
            (_fmt_label(t.get('priority')), 'F1', 7.8, (82, 82, 82)),
            (_fmt_label(t.get('status')), 'F2', 7.8, (28, 93, 67)),
            (t.get('assignee', 'Unassigned'), 'F1', 7.8, (38, 38, 38)),
        ]
        for t in tickets
    ]
    y = _draw_table(
        pdf,
        y,
        ticket_cols,
        ticket_rows,
        empty_message='No work orders recorded for this organization.',
        cont_title='OPERATIONS REPORT (CONT.)',
        cont_subtitle=subtitle,
        org_name=org_name,
        generated_at=generated_at,
    )

    y = _draw_section_title(pdf, y, 'Technician Roster & Availability', 'OPERATIONS REPORT (CONT.)', subtitle, org_name, generated_at)
    tech_cols = [
        ('Technician', MARGIN_X, 118.0, 22),
        ('Code', MARGIN_X + 118.0, 74.0, 14),
        ('Availability', MARGIN_X + 192.0, 78.0, 14),
        ('Service Area', MARGIN_X + 270.0, 96.0, 18),
        ('Active', MARGIN_X + 366.0, 48.0, 8),
        ('Status Note', MARGIN_X + 414.0, 109.0, 20),
    ]
    tech_rows = [
        [
            (t.get('name', '-'), 'F1', 8.0, (26, 26, 26)),
            (t.get('employee_code', '-'), 'F3', 7.5, (82, 82, 82)),
            (_fmt_label(t.get('availability')), 'F2', 7.8, (28, 93, 67)),
            (t.get('service_area', '-'), 'F1', 7.8, (55, 65, 81)),
            (str(t.get('active_tickets', 0)), 'F3', 7.8, (26, 26, 26)),
            (t.get('status_note') or '-', 'F1', 7.8, (82, 82, 82)),
        ]
        for t in technicians
    ]
    _draw_table(
        pdf,
        y,
        tech_cols,
        tech_rows,
        empty_message='No technicians registered in this organization.',
        cont_title='OPERATIONS REPORT (CONT.)',
        cont_subtitle=subtitle,
        org_name=org_name,
        generated_at=generated_at,
    )
    return pdf.finalize_bytes()
