"""Builds directory.json: public SkillBridge / fellowship opportunities curated for a logistics planner.
Sources: official DoD SkillBridge directory (skillbridge.mil, searched 2026-12-02) and public job postings."""
import json

SB = "https://www.skillbridge.mil/locations"
DELIV = {1: "In-person", 2: "Remote/virtual", 3: "Hybrid"}

# (org, title, location, duration, delivery, poc_email, what_you_do, notes)
official = [
 ("KVG LLC", "Transportation / Logistics Specialist or Manager; Operations Specialist/Manager", "Remote", "", 2, "skillbridge@kvg.com", "Global mission-support contractor for DoD. Openings for transportation/logistics specialists and managers, and operations specialists/managers with expeditionary experience.", ""),
 ("General Services Administration (GSA)", "Traffic Management Specialist (GS-2130)", "Remote", "31 - 60 days", 2, "jennifer.nelson@gsa.gov", "Plan and coordinate movement of critical freight supporting military operations: modal selection, regulatory compliance, in-transit visibility. Federal supply-chain career path.", "No prior traffic-management experience required; logistics/warehouse backgrounds preferred."),
 ("U.S. Customs and Border Protection (DHS)", "Management & Program Analyst (GS-11)", "Houston, TX (or Washington, DC)", "151 - 180 days", 1, "jeffrey.r.jack@cbp.dhs.gov", "Program analyst in CBP's Mission Readiness Directorate / Office of Trade. Opportunity is outside USAJOBS and only open to SkillBridge participants.", ""),
 ("Samsung Electronics America", "Samsung SkillBridge Rotational Program (Supply Chain, Retail Ops, Business Mgmt)", "Plano, TX", "", 1, "l.conrad@sea.samsung.com", "Rotations: Supply Chain Management (2 months) supporting CPFR planning/forecasting with key customers and analyzing weekly purchase/sales data; Retail Operations; Business Management.", ""),
 ("NFI", "Logistics Coordinator Program", "Terrell, TX", "91 - 120 days", 1, "pedro.urbina@nfiindustries.com", "Direct a dedicated-fleet operation: load planning, driver coordination, service-issue communication with customers, support to the project manager.", ""),
 ("TEKsystems", "Global Logistics Coordinator", "Remote", "91 - 120 days", 2, "ssearcy@teksystems.com", "Fully remote. Coordinate engagement requirements for consultant teams, order and track equipment/supplies, coordinate events, meetings and travel logistics.", "Aligned to military logistics roles."),
 ("Sierra Nevada Corporation", "Project / Program Manager Fellow", "Nevada", "91 - 120 days", 1, "militaryrecruiting@sncorp.com", "Defense contractor. Trained to lead and coordinate programmatic elements of assigned projects against cost, schedule, technical and quality requirements.", "Located in Nevada, near you now."),
 ("Wesco", "Operations Manager - Management Trainee", "Lewisville, TX", "151 - 180 days", 1, "mike.hendel@wescodist.com", "Intensive supply-chain management trainee program: order fulfillment and shipping, receiving, working capital, inventory and quality management.", ""),
 ("DHL Supply Chain", "DHL Supply Chain Military Internship", "Dallas-Fort Worth, TX", "", 1, "skillbridge@dhl.com", "Military internships preparing you for a career in supply-chain operations with the world's largest logistics provider.", ""),
 ("Charles Stark Draper Laboratory", "SkillBridge Internship: Operations, Supply Chain, Logistics, Program Mgmt", "Remote", "", 2, "mdubois@draper.com", "Internships across operations, production control, supply chain, logistics, program management, contracts, property and purchasing.", ""),
 ("Synectic Solutions", "Program Manager / Logistics Analyst / Operations Manager", "Remote", "", 2, "ivy.fiore@synecsolu.com", "Defense support contractor. Collect and analyze logistics, maintenance and acquisition data; program management, management analyst and operations manager tracks.", ""),
 ("Tyto Athene", "Acquisition Program Management / Logistics Analyst (Quantum Sky)", "Remote (CA, CO, TX sites)", "61 - 90 days", 2, "skillbridge@gotyto.com", "Defense contractor supporting USSF Space Systems Command: acquisition program management, logistics analyst and engineering roles.", "Active Secret preferred, which you have."),
 ("KBR (Trinzic)", "Program Managers / Project Managers", "Remote", "", 2, "SKILLBRIDGE@us.kbr.com", "Program and project management internships at KBR, a defense engineering and logistics contractor (37,000 employees).", ""),
 ("CACI International", "Project/Program Management or Analyst", "Remote", "", 2, "caci-skillbridge@caci.com", "Defense/intelligence contractor internships in project/program management and analyst roles.", "Must match the skillset in the specific posting."),
 ("Compass Group USA", "Supply Chain Manager", "Remote / nationwide", "14-16 weeks", 2, "military@compass-usa.com", "Supply-chain management track combining e-instruction and work experience across Compass Group's nationwide operations.", "Also offers Project Manager, Business Data Analyst and Facilities Manager tracks."),
 ("Compass Group USA", "Project Manager", "Remote / nationwide", "14-16 weeks", 2, "military@compass-usa.com", "Plan, direct and coordinate project activities to meet objectives.", ""),
 ("Cushman & Wakefield", "Operations Manager / Project Manager / Facilities Manager / Business Analyst", "Remote / nationwide", "", 2, "", "Commercial real estate services. Tracks include operations manager, project manager, facilities manager and business analyst.", "Apply via the survey on Cushman & Wakefield's SkillBridge site. Your facility-manager experience fits."),
 ("JLL Americas", "Operations Management (Ops Coordinator / Work Order Coordinator)", "Remote / nationwide", "6 months", 2, "skillbridge@jll.com", "Six-month internships nationwide; operations management track (ops coordinator, work-order coordinator, operations management).", "Facility-management background is a plus."),
 ("The MKG Group", "Project Management - Supply Chain & Production", "Remote", "", 2, "sstewart@themkggroup.com", "Process-improvement project management for supply chain and production at manufacturing facilities (defense, nuclear, lumber, apparel).", ""),
 ("MPC Holding (Ti22)", "Business Operations Specialist", "Remote/Hybrid (Northeast)", "151 - 180 days", 2, "eli.smith@mpch.com", "Manage operational components: logistics, physical security, inventory management, with potential full-time conversion.", ""),
 ("Harris Management Solutions (New Horizons)", "3PL Logistics Coordinator / Supervisor", "Houston, TX", "91 - 120 days", 1, "TjHarris@CalltheColonel.com", "Third-party logistics warehousing: ensure goods ship and deliver on schedule; manage and coordinate logistics.", ""),
 ("OneWeb Technologies (EACOWT)", "Logistics and Facility Control Specialist", "Houston, TX", "151 - 180 days", 1, "skillbridge@thekyogroup.com", "Receive, sort and distribute shipments, pick/pack/ship against orders, coordinate equipment shipments, facility control.", ""),
 ("The Manufacturing Institute", "Heroes MAKE America - Logistics", "Waco, TX", "31 - 60 days", 1, "kbowerman@nam.org", "Manufacturing career training with certifications; graduates go into logistics and supply, warehousing, production supervision and operations leadership.", ""),
 ("CHRISTUS Health", "Supply Chain / Materials Management", "Dallas or San Antonio, TX", "", 1, "CHSkillBridge@christushealth.org", "Non-clinical hospital operations internships: supply chain, materials management, logistics, finance.", ""),
 ("Consolidated Nuclear Security (Pantex)", "Contracting / Project Management / Business internships", "Amarillo, TX", "", 1, "skillbridge@y12nsc.doe.gov", "Operates the Pantex Plant for NNSA. Internship areas include contracting, project management, finance and business.", ""),
 ("Technology Service Corporation", "Procurement Specialist I (Buyer)", "Remote / Washington, DC", "151 - 180 days", 2, "Summer.Hutchins@tsc.com", "Procurement support for the Naval Research Laboratory: compliant procurement transactions and source selection with engineers.", ""),
 ("GPR Nutrition", "Procurement and Distribution Assistant", "Remote", "61 - 90 days", 2, "james.peters@gprmfg.com", "Purchasing, inventory, receiving, order prep, shipping and documentation: learn how materials are sourced and distributed.", ""),
 ("M Coach USA", "Dispatch & Operations Coordinator", "Remote", "151 - 180 days", 2, "carmina@ridemcoach.com", "Plan and execute transportation services, including high-priority DoD contracts and charters.", ""),
 ("Market/Dean", "Business Operations Coordinator", "Remote", "91 - 120 days", 2, "skillbridge@marketdeanllc.com", "Business operations, contracts and compliance support at a defense-focused 8(a) agency.", ""),
 ("Navaide", "Navy ERP Consultant (12-week program)", "Remote", "61 - 90 days", 2, "mszampruch@navaide.com", "Navy ERP system training: procure-to-pay and order-to-cash workflows, reconciliation, data analytics, audit readiness.", "Closes the ERP gap seen in $100K+ planner roles."),
 ("CLER Solutions", "Business Analyst / Consultant", "Remote", "31 - 60 days", 2, "training@clersolutions.com", "Management consulting: analyze client operations, document processes, ERP implementation and process improvement.", ""),
 ("National Security Technology Accelerator (NSTXL)", "Program Analyst", "Remote", "151 - 180 days", 2, "careers@nstxl.org", "Support the senior program manager: data analysis, reporting, coordinating project meetings.", "Lists a bachelor's degree as required."),
 ("CISA (DHS)", "Contract Performance Specialist", "Remote", "151 - 180 days", 2, "marc.poblete@cisa.dhs.gov", "Contract administration, budget execution and procurement planning in CISA's Integrated Operations Division.", "Requires Secret (you have it) and at least 120 days approved."),
 ("CISA (DHS)", "Chemical Security Management & Program Analyst", "Remote", "121 - 150 days", 2, "janine.mason@cisa.dhs.gov", "Short- and long-range planning and policy development; support sector meetings and working groups.", "Requires Secret clearance."),
 ("NASA", "Mission Operations Support Fellowship", "Remote", "91 - 120 days", 2, "agency-servicememberfellowships@mail.nasa.gov", "Work under senior employees supporting NASA mission operations planning, development and execution.", "No direct conversion; you can apply to positions afterward."),
 ("BufferSprings", "Military Partnership & Program Coordinator", "Remote/Hybrid", "90-180 days", 2, "rob@buffersprings.com", "Program coordination for military partnerships.", ""),
 ("Idea Entity", "Business Analyst / Project-Program Manager", "Remote", "91 - 120 days", 2, "recruiting@ideaentity.com", "Internship track as business analyst or project/program manager.", ""),
 ("Monterey Consultants", "Business Development & Acquisition Support", "Remote", "121 - 150 days", 2, "caty.karacia@mcix.com", "Capture management, opportunity tracking for federal contracts, proposal support, then acquisition support rotation.", ""),
 ("Veryable", "Market Operations", "Dallas, TX", "61 - 90 days", 1, "wwood@veryableops.com", "Support local market operations for a manufacturing/distribution labor marketplace startup.", ""),
 ("Charitable Recruiting (k10)", "Warehouse Supervisor OJT", "Killeen, TX", "91 - 120 days", 1, "timk@tssirecruit.us", "Plan, direct and coordinate transportation, storage and distribution activities; supervise receiving, storing and shipping.", ""),
 ("Love's Travel Stops", "General Manager / District Manager / Analyst", "Remote / nationwide", "", 2, "charles.young@loves.com", "Operations management tracks across Love's locations; also analyst roles.", ""),
 ("Home Depot", "Supply Chain Management Program (Area Supervisor / Operations Manager)", "Lacey, WA (other DCs)", "", 1, "skillbridge@homedepot.com", "Distribution-center supply-chain leadership program.", ""),
 ("GE Aerospace", "Supply Chain internship", "Remote / multiple", "", 2, "jennifer.murphy@ge.com", "SkillBridge internships including supply chain.", ""),
 ("DSV", "Freight Forwarder / Warehouse Management / Business Analyst", "Los Angeles, CA", "", 1, "Steve.Nguyen@DSV.com", "Learn global supply chain: air, road, sea forwarding, customs, warehouse management, business analysis.", ""),
 ("School of Grit", "Defense Industrial Base Operator Program", "Remote", "", 2, "info@schoolofgrit.co", "Train as a future general manager/operations leader of defense manufacturers in a squad-based program.", ""),
 ("VetsinTech", "Academy Program Coordinator", "Remote", "61 - 90 days", 2, "mpett@vetsintech.co", "Coordinate cohort logistics: scheduling, instructor and vendor coordination, LMS setup.", ""),
 ("Labatt Food Service", "Operations Manager in Training", "San Antonio, TX", "More than 180 days", 1, "kkloesel@labattfood.com", "Hands-on training in every warehouse department, leading to distribution-center management.", "Longer than your 120-day limit; ask if it can be shortened."),
 ("American Microgrid Solutions", "Business Operations Intern", "Remote", "91 - 120 days", 2, "tara.soprano@tenovallc.com", "Contract execution, document control, invoicing and milestone billing.", ""),
]

web = [
 ("RTX (Raytheon)", "SkillBridge: Supply Chain Management Specialist", "McKinney, TX", "https://zapply.jobs/jobs/505f2a1f-e3db-4875-8675-b68db49c0294/", "Supply Chain Management Specialist SkillBridge supporting Raytheon's Advanced Products & Solutions unit. Posted 2026-10-26. Needs commander approval; Excel/PowerPoint/Power BI.", True),
 ("RTX", "SkillBridge: Logistics Analyst", "Manchester, NH", "https://www.monster.com/job-openings/skillbridge-logistics-analyst-manchester-nh--bb2a14ed-25ec-4bc7-81e4-543211bcf70c", "Logistics analyst SkillBridge across Collins Aerospace, Pratt & Whitney and Raytheon.", True),
 ("Northrop Grumman", "(DoD SkillBridge) Logistics Planner", "Melbourne, FL", "https://northropgrumman.com/jobs/Manufacturing-and-Production/General/United-States-of-America/Florida/Melbourne/R10185255/dod-skillbridge-logistics-planner", "Northrop Grumman Military Internship Program (approved SkillBridge): logistics planner internship, up to 180 days, open to all ranks.", True),
 ("GE Aerospace", "Military DoD SkillBridge Program - Multiple Positions 2027", "Remote", "https://himalayas.app/companies/ge-aerospace/jobs/military-dod-skillbridge-program-multiple-positions-2027-8929369883", "For active-duty members eligible to start SkillBridge in 2027; can support any GE Aerospace business unit incl. supply chain.", True),
 ("SRS Distribution", "SkillBridge - Supply Chain Fellowship", "McKinney, TX / Remote", "https://workopia.io/jobs/789db5351d54f746bf1c0788f23e19e8", "Translate category and assortment strategy into executable field plans; inventory and margin improvement.", True),
 ("Caterpillar", "SkillBridge Fellowship (Supply Chain, Manufacturing, etc.)", "Irving or Seguin, TX (+ IL, IN, GA)", "https://careers.caterpillar.com/en/jobs/r0000385852/skillbridge-fellowship/", "Structured fellowship, usually administered through Hiring Our Heroes, across engineering, manufacturing and supply chain. Last posting's apply-by date was Aug 30, 2026; watch for the 2027 posting.", True),
 ("Ryder", "Supply Chain Corporate Fellowship (Hiring Our Heroes)", "Fort Worth, TX", "https://www.ziprecruiter.com/Jobs/Hiring-Heroes-Fellowship/--in-Texas", "12-week HOH fellowship in Ryder's Supply Chain Solutions division, managing account operations. Only for HOH-enrolled fellows.", True),
 ("Deloitte", "HOH Fellowship (12-week Remote) - Enterprise Performance (Supply Chain)", "Remote (Austin, TX)", "https://www.ziprecruiter.com/Jobs/Remote-Logistics/-in-Austin,TX", "Remote HOH fellowship in Supply Chain & Network Operations; preferred 2+ years in supply-chain planning or logistics modernization.", True),
 ("KPMG", "Senior Associate, Customer & Operations - HOH Strategy Fellowship", "Austin, TX", "https://jobs.hiringourheroes.org/jobs/in-texas?page=214", "Hiring Our Heroes strategy fellowship in customer & operations consulting.", True),
 ("Dominion Energy", "Military Fellowship Program (SkillBridge) - Supply Management", "Virginia", "https://www.ziprecruiter.com/Jobs/Dod-Skillbridge-Program-Supply-Chain", "Supply chain and logistics functions including materials and service procurement.", True),
 ("GDIT", "Logistics Technician Fellow (SkillBridge)", "Chantilly, VA", "https://www.monster.com/job-openings/logistics-technician-chantilly-va--802eec53-8551-4fb1-a310-a3918a7a674f", "Enterprise logistics operations support for an intelligence-community customer.", True),
 ("Five and Fly", "General DoD SkillBridge (Operations & Logistics)", "Remote", "https://himalayas.app/companies/five-and-fly/jobs/general-dod-skillbridge-open-application", "Tailored SkillBridge in operations & logistics or project & program management, with mentorship.", True),
 ("Rise8", "SkillBridge Intern - Growth (Business Operations)", "Remote", "https://job-boards.greenhouse.io/rise8/jobs/4723566007", "40 hr/wk apprenticeship: federal procurement, proposals and business operations.", True),
 ("Archie Supply", "Sourcing & Proposal Coordinator (HOH Fellowship)", "Remote", "https://jobs.hiringourheroes.org/jobs", "HOH fellowship in sourcing and proposal coordination.", True),
 ("Global Medical Response", "Regional Project Specialist (HOH Fellowship)", "Remote", "https://jobs.hiringourheroes.org/jobs/605789443-regional-project-specialist-hoh-fellowship-opportunity", "Manage logistics for in-person, virtual and blended training: locations, instructors, rosters, materials.", True),
 ("Lockheed Martin", "Lockheed Martin Heroes - SkillBridge internships", "Fort Worth, TX & nationwide", "https://lockheedmartin.com/en-us/careers/candidates/military-veterans/heroes.html", "SkillBridge internships and fellowships, including logistics and supply chain at Fort Worth (F-35).", True),
 ("Penske Logistics", "Military Supply Chain & Logistics Management Trainee", "Houston, TX", "https://my.recruitmilitary.com/job/45366132/Military-Supply-Chain-and-Logistics-Management-Trainee-Warehouse-Penske-Truck-Leasing-Houston-TX", "Full-time management trainee for veterans: freight, dispatch, warehouse operations, continuous improvement. Start after separation.", False),
]


BLS = {  # U.S. Bureau of Labor Statistics national median annual wage, May 2024
 "log": ("Logisticians", 80880), "pm": ("Project management specialists", 100750), "ma": ("Management analysts (incl. program analysts)", 101190),
 "ops": ("General and operations managers", 102950), "tsd": ("Transportation, storage & distribution managers", 102010),
 "buy": ("Buyers and purchasing agents", 75650), "bos": ("Business operations specialists", 80410)}
PAY_OVERRIDE = {
 "U.S. Customs and Border Protection (DHS)": "GS-11 in Houston pays $86,123 - $111,966 a year (2026 OPM Houston locality table, steps 1-10). Federal hiring after the internship is not guaranteed.",
 "General Services Administration (GSA)": "Federal GS pay; the GS grade for the follow-on job isn't listed. Ask the contact which grade conversions are hired at.",
 "CISA (DHS)": "Federal GS pay; the GS grade for the follow-on job isn't listed. Ask the contact.",
 "NASA": "No job conversion at the end of this fellowship, so there's no follow-on salary to quote.",
}
def cat(t):
    t = t.lower()
    if "program analyst" in t or "management & program" in t or "business analyst" in t or "consultant" in t: return "ma"
    if "project" in t or "program manager" in t or "program management" in t: return "pm"
    if "procure" in t or "buyer" in t or "sourcing" in t or "purchas" in t: return "buy"
    if "logistic" in t or "supply chain" in t or "traffic" in t or "freight" in t: return "log"
    if "operations manager" in t or "general manager" in t or "manager in training" in t or "management trainee" in t: return "ops"
    if "business operations" in t or "operations" in t or "coordinator" in t: return "bos"
    return None
def pay_text(o, t, sb=True):
    lines = ["PAY"]
    if sb: lines.append("During SkillBridge: you keep your full military pay and benefits; the company pays you nothing.")
    if o in PAY_OVERRIDE: lines.append("After you're hired: " + PAY_OVERRIDE[o])
    else:
        c = cat(t)
        if c:
            n, v = BLS[c]; lines.append(f"After you're hired: no salary is listed in the listing I found. Typical pay for {n}: about ${v:,}/yr (U.S. median, BLS May 2024). Ask the contact for the real range.")
        else: lines.append("After you're hired: no salary is listed in the listing I found, and I don't have a reliable typical figure for this role. Ask the contact.")
    return "\n".join(lines)

def item(o, t, loc, dur, deliv, email, what, notes):
    d = [pay_text(o, t), f"About the role\n{what}", f"Program length: {dur or 'not listed'}. Format: {DELIV.get(deliv, '')}."]
    if email:
        d.append(f"How to apply: email the program contact at {email} (from the official DoD SkillBridge directory).")
    if notes:
        d.append(f"Note: {notes}")
    d.append("Source: official DoD SkillBridge directory (skillbridge.mil), Dec 2026. Listed providers are DoD-approved.")
    return {"company": o, "title": t, "location": loc, "url": SB + "#" + (o + " " + t).replace(" ", "-")[:80], "skillbridge": True, "sbAuth": True, "sbDuration": dur,
            "remote": deliv == 2, "contact": email, "source": "directory", "dirKey": o + "|" + t, "description": "\n\n".join(d)}

items = [item(*r) for r in official]
for o, t, loc, url, what, sb in web:
    items.append({"company": o, "title": t, "location": loc, "url": url, "skillbridge": sb, "sbAuth": None,
                  "remote": loc.lower().startswith("remote"), "source": "web", "dirKey": o + "|" + t,
                  "description": pay_text(o, t, sb) + f"\n\nAbout the role\n{what}\nSource: public job posting found Dec 2026 — open the link to confirm it's still accepting applications."})
out = {"version": "2026-12-02b", "count": len(items), "items": items}
json.dump(out, open("directory.json", "w"), ensure_ascii=False, indent=0)
print(len(items))
