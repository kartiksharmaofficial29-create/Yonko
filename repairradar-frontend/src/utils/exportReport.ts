import type { OperationsReportBundle, TicketAuditReportBundle } from '@/types';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatLabel(value: string): string {
  if (!value) return '-';
  return value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso || '-';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function buildOperationsReportHtml(bundle: OperationsReportBundle): string {
  const { summary, overview, tickets, technicians } = bundle;
  const generatedLabel = formatTimestamp(bundle.generated_at);

  const categoryEntries = Object.entries(overview.tickets_by_category || {});
  const priorityEntries = Object.entries(overview.tickets_by_priority || {});

  const categoryRows =
    categoryEntries.length > 0
      ? categoryEntries
          .map(
            ([k, v]) =>
              `<tr><td>${escapeHtml(formatLabel(k))}</td><td class="num">${escapeHtml(v)}</td></tr>`
          )
          .join('')
      : '<tr><td colspan="2" class="empty">No categorized work orders in window</td></tr>';

  const priorityRows =
    priorityEntries.length > 0
      ? priorityEntries
          .map(
            ([k, v]) =>
              `<tr><td>${escapeHtml(formatLabel(k))}</td><td class="num">${escapeHtml(v)}</td></tr>`
          )
          .join('')
      : '<tr><td colspan="2" class="empty">No priority records in window</td></tr>';

  const ticketRows =
    tickets.length > 0
      ? tickets
          .map(
            (t) => `
          <tr>
            <td class="mono">${escapeHtml(t.ticket_number)}</td>
            <td>${escapeHtml(t.title)}</td>
            <td>${escapeHtml(t.machine)}</td>
            <td>${escapeHtml(formatLabel(t.category))}</td>
            <td>${escapeHtml(formatLabel(t.priority))}</td>
            <td><span class="pill">${escapeHtml(formatLabel(t.status))}</span></td>
            <td>${escapeHtml(t.assignee)}</td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="7" class="empty">No maintenance work orders recorded yet.</td></tr>';

  const techRows =
    technicians.length > 0
      ? technicians
          .map(
            (tech) => `
          <tr>
            <td><strong>${escapeHtml(tech.name)}</strong></td>
            <td class="mono">${escapeHtml(tech.employee_code)}</td>
            <td><span class="pill">${escapeHtml(formatLabel(tech.availability))}</span></td>
            <td>${escapeHtml(tech.service_area)}</td>
            <td class="num">${escapeHtml(tech.active_tickets)}</td>
            <td>${escapeHtml(tech.status_note || '-')}</td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="6" class="empty">No technicians registered in workspace.</td></tr>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>WAPOL Operations Report — ${escapeHtml(bundle.organization_name)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 36px 40px;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #1A1A1A;
      background: #FAFAFB;
      line-height: 1.45;
    }
    .sheet {
      max-width: 1020px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #EAEAEA;
      border-radius: 12px;
      padding: 32px 36px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 1px solid #EEEEEE;
      padding-bottom: 18px;
      margin-bottom: 24px;
    }
    .brand {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #0071E3;
      margin-bottom: 6px;
    }
    h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 700;
      color: #1A1A1A;
    }
    .meta {
      font-size: 12px;
      color: #737373;
      text-align: right;
    }
    .print-actions {
      margin-top: 8px;
    }
    .print-btn {
      background: #212121;
      color: #FFFFFF;
      border: none;
      border-radius: 6px;
      padding: 6px 12px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 24px;
    }
    .kpi {
      border: 1px solid #EEEEEE;
      border-radius: 10px;
      padding: 14px 16px;
      background: #FAFAFB;
    }
    .kpi-label {
      font-size: 11px;
      font-weight: 500;
      color: #737373;
      margin-bottom: 6px;
    }
    .kpi-value {
      font-size: 22px;
      font-weight: 700;
      color: #1A1A1A;
    }
    .kpi-sub {
      font-size: 11px;
      color: #8E8E93;
      margin-top: 4px;
    }
    .split {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    h2 {
      font-size: 13px;
      font-weight: 600;
      color: #1A1A1A;
      margin: 0 0 10px 0;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      margin-bottom: 22px;
      border: 1px solid #EEEEEE;
      border-radius: 8px;
      overflow: hidden;
    }
    th {
      background: #F7F7F8;
      color: #525252;
      font-weight: 600;
      text-align: left;
      padding: 9px 12px;
      border-bottom: 1px solid #EEEEEE;
      font-size: 11px;
    }
    td {
      padding: 9px 12px;
      border-bottom: 1px solid #F3F3F5;
      color: #262626;
      vertical-align: top;
    }
    tr:last-child td { border-bottom: none; }
    .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; font-weight: 600; }
    .pill {
      display: inline-block;
      background: #F7F7F8;
      border: 1px solid #EAEAEA;
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 500;
      color: #262626;
    }
    .empty { text-align: center; color: #8E8E93; padding: 18px; }
    .footer {
      margin-top: 12px;
      padding-top: 14px;
      border-top: 1px solid #EEEEEE;
      font-size: 11px;
      color: #8E8E93;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; padding: 0; max-width: none; }
      .print-actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">WAPOL · Operations Summary Report</div>
        <h1>${escapeHtml(bundle.organization_name)}</h1>
      </div>
      <div class="meta">
        <div>Generated: ${escapeHtml(generatedLabel)}</div>
        <div>Reporting Window: Last ${escapeHtml(bundle.time_window_days)} Days</div>
        <div class="print-actions">
          <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
        </div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Total Work Orders</div>
        <div class="kpi-value">${escapeHtml(summary.total_tickets)}</div>
        <div class="kpi-sub">Open: ${escapeHtml(summary.open_tickets)} · In Progress: ${escapeHtml(summary.in_progress_tickets)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Resolved / Closed</div>
        <div class="kpi-value">${escapeHtml(summary.resolved_tickets)}</div>
        <div class="kpi-sub">Avg Resolution: ${escapeHtml(overview.avg_resolution_time_hours)}h</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Overdue (&gt;48h Backlog)</div>
        <div class="kpi-value">${escapeHtml(summary.overdue_tickets)}</div>
        <div class="kpi-sub">Pending Reports: ${escapeHtml(summary.pending_reports_count)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Plant Capacity</div>
        <div class="kpi-value">${escapeHtml(summary.operational_machines_count)}</div>
        <div class="kpi-sub">Active Technicians: ${escapeHtml(summary.active_technicians_count)}</div>
      </div>
    </div>

    <div class="split">
      <div>
        <h2>Work Orders by Category</h2>
        <table>
          <thead><tr><th>Category</th><th class="num">Count</th></tr></thead>
          <tbody>${categoryRows}</tbody>
        </table>
      </div>
      <div>
        <h2>Work Orders by Priority</h2>
        <table>
          <thead><tr><th>Priority</th><th class="num">Count</th></tr></thead>
          <tbody>${priorityRows}</tbody>
        </table>
      </div>
    </div>

    <h2>Recent Maintenance Work Orders</h2>
    <table>
      <thead>
        <tr>
          <th>Ticket #</th>
          <th>Summary</th>
          <th>Machine</th>
          <th>Category</th>
          <th>Priority</th>
          <th>Status</th>
          <th>Assignee</th>
        </tr>
      </thead>
      <tbody>${ticketRows}</tbody>
    </table>

    <h2>Technician Roster &amp; Availability</h2>
    <table>
      <thead>
        <tr>
          <th>Technician</th>
          <th>Code</th>
          <th>Availability</th>
          <th>Service Area</th>
          <th class="num">Active Queue</th>
          <th>Status Note</th>
        </tr>
      </thead>
      <tbody>${techRows}</tbody>
    </table>

    <div class="footer">
      <span>WAPOL Industrial Maintenance Operations</span>
      <span>Confidential — Internal Company Operations Report</span>
    </div>
  </div>
</body>
</html>`;
}

export function openPrintableOperationsReport(bundle: OperationsReportBundle): void {
  const html = buildOperationsReportHtml(bundle);
  const popup = window.open('', '_blank', 'noopener,noreferrer,width=1100,height=800');
  if (popup) {
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    setTimeout(() => {
      try {
        popup.focus();
        popup.print();
      } catch {
        // User can print manually via the Print button inside the report
      }
    }, 250);
    return;
  }

  // Fallback if browser blocks popups: download the self-contained HTML report
  const safeOrg =
    bundle.organization_name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') ||
    'wapol';
  triggerBlobDownload(
    new Blob([html], { type: 'text/html;charset=utf-8' }),
    `${safeOrg}_operations_report.html`
  );
}

export function buildTicketAuditReportHtml(bundle: TicketAuditReportBundle): string {
  const { ticket, machine, metrics, fault_report, events, activity_logs } = bundle;
  const generatedLabel = formatTimestamp(bundle.generated_at);

  const checklistItems =
    fault_report?.recommended_checklist && fault_report.recommended_checklist.length > 0
      ? fault_report.recommended_checklist
          .map((item) => `<li>${escapeHtml(item)}</li>`)
          .join('')
      : '<li class="empty-inline">No checklist items attached.</li>';

  const eventRows =
    events.length > 0
      ? events
          .map(
            (ev) => `
          <tr>
            <td class="mono">${escapeHtml(ev.timestamp ? formatTimestamp(ev.timestamp) : '-')}</td>
            <td><strong>${escapeHtml(ev.event_type_label || formatLabel(ev.event_type))}</strong></td>
            <td>${escapeHtml(ev.actor_name)} <span class="muted">(${escapeHtml(ev.actor_role)})</span></td>
            <td>${
              ev.from_status || ev.to_status
                ? `${escapeHtml(ev.from_status ? formatLabel(ev.from_status) : 'Start')} &rarr; ${escapeHtml(ev.to_status ? formatLabel(ev.to_status) : '-')}`
                : '-'
            }</td>
            <td>${escapeHtml(ev.note || '-')}</td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="5" class="empty">No work order lifecycle events recorded.</td></tr>';

  const activityRows =
    activity_logs.length > 0
      ? activity_logs
          .map(
            (log) => `
          <tr>
            <td class="mono">${escapeHtml(log.timestamp ? formatTimestamp(log.timestamp) : '-')}</td>
            <td class="mono">${escapeHtml(formatLabel(log.action))}</td>
            <td>${escapeHtml(log.actor_name)} <span class="muted">(${escapeHtml(log.actor_role)})</span></td>
            <td>${escapeHtml(log.description)}</td>
          </tr>`
          )
          .join('')
      : '<tr><td colspan="4" class="empty">No system audit entries matched this ticket.</td></tr>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Audit Report — ${escapeHtml(ticket.ticket_number)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 36px;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", sans-serif;
      color: #1D1D1F;
      background: #F5F5F7;
      line-height: 1.5;
    }
    .sheet {
      max-width: 980px;
      margin: 0 auto;
      background: #FFFFFF;
      border: 1px solid #E5E7EB;
      border-radius: 12px;
      padding: 32px 36px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-bottom: 1px solid #E5E7EB;
      padding-bottom: 18px;
      margin-bottom: 22px;
    }
    .brand {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #0071E3;
      margin-bottom: 4px;
    }
    h1 { margin: 0; font-size: 21px; font-weight: 700; color: #1D1D1F; }
    .sub { margin-top: 4px; font-size: 13px; color: #52525B; }
    .meta { font-size: 12px; color: #6E6E73; text-align: right; }
    .print-btn {
      margin-top: 8px;
      background: #1D1D1F;
      color: #FFFFFF;
      border: none;
      border-radius: 6px;
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 22px;
    }
    .kpi {
      border: 1px solid #E5E7EB;
      border-radius: 10px;
      padding: 12px 14px;
      background: #FAFAFB;
    }
    .kpi-label { font-size: 11px; color: #6E6E73; margin-bottom: 4px; font-weight: 500; }
    .kpi-value { font-size: 17px; font-weight: 700; color: #1D1D1F; }
    .kpi-sub { font-size: 11px; color: #6E6E73; margin-top: 2px; }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 22px;
    }
    .box {
      border: 1px solid #E5E7EB;
      border-radius: 10px;
      padding: 14px 16px;
      background: #FFFFFF;
    }
    .box h3 {
      margin: 0 0 10px 0;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #6E6E73;
    }
    dl { margin: 0; display: grid; grid-template-columns: 130px 1fr; row-gap: 6px; font-size: 12px; }
    dt { color: #6E6E73; }
    dd { margin: 0; color: #1D1D1F; font-weight: 500; }
    h2 { font-size: 13px; font-weight: 600; color: #1D1D1F; margin: 20px 0 10px 0; }
    .desc-block {
      border: 1px solid #E5E7EB;
      background: #FAFAFB;
      border-radius: 8px;
      padding: 12px 14px;
      font-size: 12.5px;
      color: #1D1D1F;
      margin-bottom: 14px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      border: 1px solid #E5E7EB;
      border-radius: 8px;
      overflow: hidden;
      margin-bottom: 18px;
    }
    th {
      background: #F5F5F7;
      color: #52525B;
      font-weight: 600;
      text-align: left;
      padding: 8px 11px;
      border-bottom: 1px solid #E5E7EB;
      font-size: 11px;
    }
    td {
      padding: 8px 11px;
      border-bottom: 1px solid #F1F5F9;
      color: #1D1D1F;
      vertical-align: top;
    }
    tr:last-child td { border-bottom: none; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
    .muted { color: #6E6E73; font-size: 11px; }
    .empty { text-align: center; color: #6E6E73; padding: 14px; }
    .empty-inline { color: #6E6E73; list-style: none; }
    ul { margin: 6px 0 0 18px; padding: 0; font-size: 12px; }
    .footer {
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1px solid #E5E7EB;
      font-size: 11px;
      color: #6E6E73;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .sheet { border: none; padding: 0; max-width: none; }
      .print-btn { display: none; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">WAPOL · Work Order Audit Dossier</div>
        <h1>${escapeHtml(ticket.ticket_number)} — ${escapeHtml(ticket.title)}</h1>
        <div class="sub">${escapeHtml(bundle.organization_name)} · Status: ${escapeHtml(formatLabel(ticket.status))}</div>
      </div>
      <div class="meta">
        <div>Generated: ${escapeHtml(generatedLabel)}</div>
        <div>Requested By: ${escapeHtml(bundle.generated_by.name)} (${escapeHtml(bundle.generated_by.role)})</div>
        <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Current Status</div>
        <div class="kpi-value">${escapeHtml(formatLabel(ticket.status))}</div>
        <div class="kpi-sub">Priority: ${escapeHtml(formatLabel(ticket.priority))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Dispatch Response</div>
        <div class="kpi-value">${metrics.response_time_hours !== null ? `${escapeHtml(metrics.response_time_hours)}h` : '-'}</div>
        <div class="kpi-sub">Created to Assigned</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Total Turnaround</div>
        <div class="kpi-value">${metrics.total_turnaround_hours !== null ? `${escapeHtml(metrics.total_turnaround_hours)}h` : '-'}</div>
        <div class="kpi-sub">${metrics.event_count} lifecycle events</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Assigned Technician</div>
        <div class="kpi-value" style="font-size:14px">${escapeHtml(ticket.assigned_technician_name || 'Unassigned')}</div>
        <div class="kpi-sub">${escapeHtml(ticket.assigned_technician_code || '-')}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="box">
        <h3>Work Order &amp; Asset Details</h3>
        <dl>
          <dt>Machine</dt><dd>${escapeHtml(machine?.name || '-')}</dd>
          <dt>Asset Type</dt><dd>${escapeHtml(machine?.machine_type || '-')}</dd>
          <dt>Location</dt><dd>${escapeHtml(machine?.location || '-')}</dd>
          <dt>Serial / Model</dt><dd>${escapeHtml([machine?.serial_number, machine?.model_number].filter(Boolean).join(' / ') || '-')}</dd>
          <dt>Category</dt><dd>${escapeHtml(formatLabel(ticket.category))}</dd>
          <dt>Created By</dt><dd>${escapeHtml(ticket.created_by_name)} (${escapeHtml(ticket.created_by_role)})</dd>
        </dl>
      </div>
      <div class="box">
        <h3>Lifecycle Timestamps</h3>
        <dl>
          <dt>Created</dt><dd class="mono">${escapeHtml(ticket.created_at ? formatTimestamp(ticket.created_at) : '-')}</dd>
          <dt>Assigned</dt><dd class="mono">${escapeHtml(ticket.assigned_at ? formatTimestamp(ticket.assigned_at) : '-')}</dd>
          <dt>Started</dt><dd class="mono">${escapeHtml(ticket.started_at ? formatTimestamp(ticket.started_at) : '-')}</dd>
          <dt>Resolved</dt><dd class="mono">${escapeHtml(ticket.resolved_at ? formatTimestamp(ticket.resolved_at) : '-')}</dd>
          <dt>Closed</dt><dd class="mono">${escapeHtml(ticket.closed_at ? formatTimestamp(ticket.closed_at) : '-')}</dd>
          <dt>Evidence Files</dt><dd>${escapeHtml(fault_report?.evidence_images?.length ?? 0)} attachment(s)</dd>
        </dl>
      </div>
    </div>

    <h2>Reported Issue &amp; Resolution Summary</h2>
    <div class="desc-block">
      <strong>Fault Description:</strong> ${escapeHtml(ticket.description || fault_report?.normalized_text || fault_report?.raw_text || '-')}
      ${
        ticket.resolution_note
          ? `<br /><br /><strong>Resolution / Verification Summary:</strong> ${escapeHtml(ticket.resolution_note)}`
          : ''
      }
    </div>

    ${
      fault_report?.recommended_checklist && fault_report.recommended_checklist.length > 0
        ? `<div class="box" style="margin-bottom:18px;"><h3>Standard Safety &amp; Inspection Checklist</h3><ul>${checklistItems}</ul></div>`
        : ''
    }

    <h2>Complete Ticket Lifecycle Log</h2>
    <table>
      <thead>
        <tr>
          <th>Timestamp</th>
          <th>Event</th>
          <th>Actor</th>
          <th>Transition</th>
          <th>Details / Notes</th>
        </tr>
      </thead>
      <tbody>${eventRows}</tbody>
    </table>

    <h2>Company Activity Audit Trail</h2>
    <table>
      <thead>
        <tr>
          <th>Timestamp</th>
          <th>Action</th>
          <th>Actor</th>
          <th>Audit Description</th>
        </tr>
      </thead>
      <tbody>${activityRows}</tbody>
    </table>

    <div class="footer">
      <span>WAPOL Industrial Maintenance Operations · Immutable Audit Record</span>
      <span>${escapeHtml(ticket.ticket_number)} · ${escapeHtml(bundle.organization_name)}</span>
    </div>
  </div>
</body>
</html>`;
}

export function openPrintableTicketAuditReport(bundle: TicketAuditReportBundle): void {
  const html = buildTicketAuditReportHtml(bundle);
  const popup = window.open('', '_blank', 'noopener,noreferrer,width=1060,height=820');
  if (popup) {
    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    setTimeout(() => {
      try {
        popup.focus();
        popup.print();
      } catch {
        // User can print manually via the Print button inside the report
      }
    }, 250);
    return;
  }

  const safeNum =
    bundle.ticket.ticket_number.replace(/[^a-zA-Z0-9_-]+/g, '_') || `ticket_${bundle.ticket.id}`;
  triggerBlobDownload(
    new Blob([html], { type: 'text/html;charset=utf-8' }),
    `${safeNum}_audit_report.html`
  );
}
