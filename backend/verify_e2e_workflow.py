import os
import sys
import io
import requests
from PIL import Image

BASE_URL = os.environ.get("WAPOL_API_BASE_URL", "http://localhost:8000/api/v1")
E2E_ADMIN_EMAIL = os.environ.get("WAPOL_E2E_ADMIN_EMAIL", "admin@repairradar.com")
E2E_ADMIN_PASSWORD = os.environ.get("WAPOL_E2E_ADMIN_PASSWORD", "")
E2E_SUP_PASSWORD = os.environ.get("WAPOL_E2E_SUP_PASSWORD", "")
E2E_TECH_PASSWORD = os.environ.get("WAPOL_E2E_TECH_PASSWORD", "")

def create_test_image():
    img_byte_arr = io.BytesIO()
    image = Image.new("RGB", (100, 100), color=(73, 109, 137))
    image.save(img_byte_arr, format="JPEG")
    img_byte_arr.seek(0)
    return img_byte_arr

def run_e2e_verification():
    print("=" * 65)
    print("STARTING REPAIRRADAR END-TO-END WORKFLOW INTEGRATION VERIFICATION")
    print("=" * 65)

    # 1. Admin Authentication
    if not E2E_ADMIN_PASSWORD or not E2E_SUP_PASSWORD or not E2E_TECH_PASSWORD:
        raise RuntimeError(
            "Set WAPOL_E2E_ADMIN_PASSWORD, WAPOL_E2E_SUP_PASSWORD, and WAPOL_E2E_TECH_PASSWORD env vars before running E2E script."
        )
    print("\n[Step 1] Admin Authentication & Verification...")
    admin_login_res = requests.post(f"{BASE_URL}/auth/login/", json={
        "email": E2E_ADMIN_EMAIL,
        "password": E2E_ADMIN_PASSWORD
    })
    assert admin_login_res.status_code == 200, f"Admin login failed: {admin_login_res.text}"
    admin_data = admin_login_res.json()
    admin_token = admin_data["tokens"]["access"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}
    print("✓ Admin successfully authenticated")

    # Check Admin profile
    me_res = requests.get(f"{BASE_URL}/auth/me/", headers=admin_headers)
    assert me_res.status_code == 200, f"Me endpoint failed: {me_res.text}"
    me_data = me_res.json().get("data", me_res.json())
    assert me_data["role"] == "admin"
    print(f"✓ Verified Admin profile: {me_data['email']} (Role: {me_data['role']})")

    # Provision Technician via Admin
    tech_email = "marcus.technician@repairradar.com"
    tech_create_payload = {
        "email": tech_email,
        "full_name": "Marcus Vance",
        "password": E2E_TECH_PASSWORD,
        "phone_number": "+15550199",
        "service_area": "Sector 4B",
        "years_of_experience": 6,
        "expertise_description": "Hydraulics, high-pressure valves, and industrial pump maintenance."
    }
    create_tech_res = requests.post(f"{BASE_URL}/technicians/", json=tech_create_payload, headers=admin_headers)
    if create_tech_res.status_code == 201:
        tech_data = create_tech_res.json()
        tech_id = tech_data.get("data", tech_data)["id"]
        print(f"✓ Provisioned new technician: {tech_email} (ID: {tech_id})")
    elif create_tech_res.status_code == 400 and ("already exists" in create_tech_res.text or "unique" in create_tech_res.text):
        print(f"✓ Technician {tech_email} already provisioned, fetching ID")
        techs_res = requests.get(f"{BASE_URL}/technicians/", headers=admin_headers).json()
        techs_list = techs_res.get("results", techs_res) if isinstance(techs_res, dict) else techs_res
        tech_id = [t["id"] for t in techs_list if t.get("email") == tech_email][0]
    else:
        raise AssertionError(f"Failed to provision technician: {create_tech_res.text}")

    # 2. Public Supervisor Registration & Auth
    print("\n[Step 2] Public Supervisor Registration & Authentication...")
    sup_email = "elena.supervisor@repairradar.com"
    sup_register_payload = {
        "email": sup_email,
        "full_name": "Elena Rostova",
        "phone_number": "+15550144",
        "password": E2E_SUP_PASSWORD,
        "password_confirm": E2E_SUP_PASSWORD
    }
    reg_res = requests.post(f"{BASE_URL}/auth/register/", json=sup_register_payload)
    if reg_res.status_code == 201:
        print(f"✓ Registered public supervisor: {sup_email}")
    else:
        print(f"ℹ Supervisor registration returned {reg_res.status_code} (already registered)")

    # Log in as Supervisor
    sup_login_res = requests.post(f"{BASE_URL}/auth/login/", json={
        "email": sup_email,
        "password": E2E_SUP_PASSWORD
    })
    assert sup_login_res.status_code == 200, f"Supervisor login failed: {sup_login_res.text}"
    sup_token = sup_login_res.json()["tokens"]["access"]
    sup_headers = {"Authorization": f"Bearer {sup_token}"}
    print("✓ Supervisor authenticated with JWT")

    # 3. Machine Retrieval or Creation
    print("\n[Step 3] Machine Registry Check...")
    machines_res = requests.get(f"{BASE_URL}/machines/", headers=sup_headers)
    assert machines_res.status_code == 200, f"Fetch machines failed: {machines_res.text}"
    machines_data = machines_res.json()
    machines = machines_data.get("results", machines_data) if isinstance(machines_data, dict) else machines_data

    machine_id = None
    if len(machines) > 0:
        machine_id = machines[0]["id"]
        print(f"✓ Using machine: {machines[0]['name']} (ID: {machine_id})")
    else:
        mach_create_res = requests.post(f"{BASE_URL}/machines/", json={
            "name": "High-Pressure Hydraulic Pump 04",
            "serial_number": "PUMP-HYD-9981",
            "model_number": "HP-400X",
            "manufacturer": "Bosch Rexroth",
            "category": "hydraulic",
            "criticality": "high",
            "location_zone": "Sector 4B",
            "status": "operational"
        }, headers=sup_headers)
        assert mach_create_res.status_code in [200, 201], f"Create machine failed: {mach_create_res.text}"
        machine_id = mach_create_res.json()["id"]
        print(f"✓ Created new machine ID: {machine_id}")

    # 4. Fault Report Creation with Multipart Evidence Image
    print("\n[Step 4] Fault Report Creation with Evidence Image...")
    img_data = create_test_image()
    files = {
        "images": ("rupture_evidence.jpg", img_data, "image/jpeg")
    }
    report_data = {
        "raw_text": "High pressure seal failure on Hydraulic Pump 04. Fluid pressure dropping dangerously and heavy oil mist spreading over Sector 4B floor.",
        "machine": machine_id
    }
    report_res = requests.post(f"{BASE_URL}/fault-reports/", data=report_data, files=files, headers=sup_headers)
    assert report_res.status_code == 201, f"Create fault report failed: {report_res.text}"
    report_wrapper = report_res.json()
    report = report_wrapper.get("data", report_wrapper)
    report_id = report["id"]
    print(f"✓ Fault report created successfully (ID: {report_id})")
    print(f"  Images attached: {len(report.get('images', []))}")
    assert len(report.get("images", [])) >= 1, "Image was not saved to fault report!"

    # 5. NLP Analysis Execution (Triage)
    print("\n[Step 5] Triggering NLP Analysis & Human Review Guardrails...")
    analyze_res = requests.post(f"{BASE_URL}/fault-reports/{report_id}/analyze/", headers=sup_headers)
    assert analyze_res.status_code == 200, f"NLP analysis failed: {analyze_res.text}"
    analyze_data = analyze_res.json().get("data", analyze_res.json())
    suggested_cat = analyze_data.get("suggested_category")
    suggested_pri = analyze_data.get("suggested_priority")
    print(f"✓ NLP Suggestion: Category={suggested_cat}, Priority={suggested_pri}")
    print(f"  Symptoms identified: {analyze_data.get('extracted_symptoms')}")

    # 6. Supervisor Review and Confirmation
    print("\n[Step 6] Supervisor Confirmation & Field Review...")
    patch_res = requests.patch(f"{BASE_URL}/fault-reports/{report_id}/", json={
        "final_category": "hydraulic",
        "final_priority": "urgent",
        "supervisor_notes": "Confirmed hydraulic failure. Priority elevated to urgent due to oil mist hazard."
    }, headers=sup_headers)
    assert patch_res.status_code == 200, f"Report review update failed: {patch_res.text}"
    print("✓ Supervisor review confirmed: final_category=hydraulic, final_priority=urgent")

    # 7. Convert Report to Work Order (Ticket)
    print("\n[Step 7] Converting Reviewed Fault Report to Work Order...")
    convert_res = requests.post(f"{BASE_URL}/fault-reports/{report_id}/convert-to-ticket/", headers=sup_headers)
    assert convert_res.status_code in [200, 201], f"Ticket conversion failed: {convert_res.text}"
    ticket_data = convert_res.json()
    ticket = ticket_data.get("data", ticket_data)
    ticket_id = ticket["id"]
    ticket_num = ticket["ticket_number"]
    print(f"✓ Work Order Created: {ticket_num} (ID: {ticket_id})")
    print(f"  Category: {ticket['category']}, Priority: {ticket['priority']}, Status: {ticket['status']}")

    # 8. Technician Recommendations & Assignment
    print("\n[Step 8] Technician Matching & Assignment...")
    matches_res = requests.get(f"{BASE_URL}/tickets/{ticket_id}/technician-matches/", headers=sup_headers)
    assert matches_res.status_code == 200, f"Technician matches failed: {matches_res.text}"
    matches = matches_res.json().get("data", matches_res.json())
    print(f"✓ Recommendations retrieved ({len(matches)} options)")

    assign_res = requests.post(f"{BASE_URL}/tickets/{ticket_id}/assign/", json={
        "technician_id": tech_id,
        "note": "Urgent dispatch to Sector 4B. Bring hydraulic seal replacement kit."
    }, headers=sup_headers)
    assert assign_res.status_code == 200, f"Assignment failed: {assign_res.text}"
    print(f"✓ Assigned Work Order to Technician ID {tech_id}")

    # 9. Technician Workflow & IDOR Protection Verification
    print("\n[Step 9] Technician Workflow & IDOR Verification...")
    tech_login_res = requests.post(f"{BASE_URL}/auth/login/", json={
        "email": tech_email,
        "password": E2E_TECH_PASSWORD
    })
    assert tech_login_res.status_code == 200, f"Tech login failed: {tech_login_res.text}"
    tech_token = tech_login_res.json()["tokens"]["access"]
    tech_headers = {"Authorization": f"Bearer {tech_token}"}

    # IDOR Check: Technician cannot access Supervisor Activity
    forbidden_audit = requests.get(f"{BASE_URL}/analytics/supervisor-activity/", headers=tech_headers)
    assert forbidden_audit.status_code in [401, 403], f"IDOR check failed! Tech could access audit log: {forbidden_audit.status_code}"
    print("✓ IDOR Check Passed: Technician strictly blocked from Supervisor Activity Audit Log (HTTP 403)")

    # Technician starts work (Assigned -> In Progress)
    start_res = requests.patch(f"{BASE_URL}/tickets/{ticket_id}/status/", json={
        "status": "in_progress",
        "note": "Arrived on scene in Sector 4B. Isolated pump valves and safely relieved hydraulic pressure."
    }, headers=tech_headers)
    assert start_res.status_code == 200, f"Transition to in_progress failed: {start_res.text}"
    print("✓ Technician updated status to 'in_progress'")

    # Technician resolves work (In Progress -> Resolved) with mandatory resolution notes
    resolve_res = requests.patch(f"{BASE_URL}/tickets/{ticket_id}/status/", json={
        "status": "resolved",
        "resolution_note": "Replaced cracked nitrile primary O-ring seal with Viton high-temperature seal. Cleaned reservoir and ran 20-minute pressure test at 300 bar. No leaks detected."
    }, headers=tech_headers)
    assert resolve_res.status_code == 200, f"Transition to resolved failed: {resolve_res.text}"
    print("✓ Technician updated status to 'resolved' with full resolution notes")

    # 10. Supervisor Formal Sign-off and Closure
    print("\n[Step 10] Supervisor Verification Sign-off & Closure...")
    close_res = requests.post(f"{BASE_URL}/tickets/{ticket_id}/close/", json={
        "closure_note": "Inspected Sector 4B. Pressure gauge stable, area cleaned and cleared for full production resumption."
    }, headers=sup_headers)
    assert close_res.status_code == 200, f"Ticket closure failed: {close_res.text}"
    closed_ticket = close_res.json().get("data", close_res.json())
    assert closed_ticket["status"] == "closed", f"Expected closed, got {closed_ticket['status']}"
    assert closed_ticket.get("closed_at") is not None, "closed_at must be populated"
    print(f"✓ Work Order {ticket_num} officially verified and closed by Supervisor")

    # 11. Admin Audit Trail Verification
    print("\n[Step 11] Admin Supervisor Activity Audit Verification...")
    audit_res = requests.get(f"{BASE_URL}/analytics/supervisor-activity/", headers=admin_headers)
    assert audit_res.status_code == 200, f"Fetch audit logs failed: {audit_res.text}"
    logs = audit_res.json().get("results", audit_res.json())
    actions_found = [log["action"] for log in logs]
    print(f"✓ Audit log records verified ({len(logs)} entries):")
    for action in set(actions_found):
        print(f"  • {action}")
    assert any("ticket" in a or "report" in a or "triage" in a for a in actions_found), "Expected actions not recorded in ActivityLog!"

    print("\n" + "=" * 65)
    print("ALL 11 END-TO-END WORKFLOW INTEGRATION PHASES VERIFIED SUCCESSFULLY!")
    print("=" * 65)

if __name__ == "__main__":
    try:
        run_e2e_verification()
    except Exception as e:
        print(f"\n❌ E2E Verification failed: {e}", file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)
