export const STAIR_EVIDENCE={
  "version": "2026-12-01",
  "jurisdiction": "PEI, Canada",
  "sources": [
    {
      "id": "PEI-OHS-EC180-87-2025-22",
      "authority": "Government of Prince Edward Island",
      "title": "Occupational Health and Safety Act General Regulations",
      "designation": "EC180/87",
      "consolidation": "2025-01-01",
      "checked": "2026-12-01",
      "url": "https://www.princeedwardisland.ca/sites/default/files/legislation/o1-01g-occupational_health_and_safety_act_general_regulations.pdf#page=35",
      "printedPage": 35,
      "pdfPageIndex": 34,
      "evidence": "CLAUSE VERIFIED in inspected consolidation; later amendments and project applicability not established",
      "claims": [
        {
          "id": "PEI-OHS-22.6-f",
          "locator": "22.6(f)",
          "scope": "Non-service stairs",
          "summary": "Minimum tread depth 280 mm (excluding projections); riser height 125–180 mm."
        },
        {
          "id": "PEI-OHS-22.6-s",
          "locator": "22.6(s)",
          "scope": "Service stairs",
          "summary": "Minimum clear stair width 914 mm."
        },
        {
          "id": "PEI-OHS-22.6-t",
          "locator": "22.6(t)",
          "scope": "Service stairs",
          "summary": "Maximum pitch 50°; minimum tread width 152 mm (source terminology: width)."
        }
      ]
    },
    {
      "id": "PEI-BCR-EC177-20-2024-2",
      "authority": "Government of Prince Edward Island",
      "title": "Building Codes Regulations",
      "designation": "EC177/20; amendment EC179/24",
      "consolidation": "2024-03-31",
      "checked": "2026-12-01",
      "url": "https://www.princeedwardisland.ca/sites/default/files/legislation/b05-1-1-building_code_act_building_code_regulations.pdf#page=6",
      "printedPage": 6,
      "pdfPageIndex": 5,
      "evidence": "CLAUSE VERIFIED in inspected consolidation; project applicability not established",
      "claims": [
        {
          "id": "PEI-BCR-2-1",
          "locator": "2(1)",
          "scope": "Building code adoption",
          "summary": "Adopts NBC 2020 with NRC updates and provincial Schedules A and B."
        }
      ]
    }
  ],
  "limitations": [
    "This is a dated, manually reviewed snapshot, not live legal retrieval.",
    "Confirm later amendments, building classification, permit dates, service-stair status and overlapping requirements with the AHJ.",
    "NBC stair-dimension clauses are not verified in this release; consult the adopted text.",
    "No compliance determination."
  ]
};

// Only the reviewed PEI stair topic; avoid treating other code requests as covered.
export function stairResearch(question){
 if(!/\b(pei|p\.e\.i\.|prince edward island)\b/i.test(question)||!/\b(stairs?|stairways?|treads?|risers?)\b/i.test(question))return null;
 const s=STAIR_EVIDENCE.sources;
 return {kind:"source-backed-partial",text:["## PEI stair research — dated official evidence",
 "Reviewed source snapshot: 2026-12-01. No AI inference used.",
 "## Workplace stairs — OHS General Regulations EC180/87",
 "Consolidation current to "+s[0].consolidation+"; printed page 35. [1]",
 ...s[0].claims.map(c=>c.locator+" — "+c.scope+": "+c.summary+" [1]"),
 "## Building code adoption",
 s[1].claims[0].locator+" — "+s[1].claims[0].summary+" [2]",
 "## Applicability and missing evidence",
 ...STAIR_EVIDENCE.limitations].join("\n"),sources:s.map((v,i)=>({label:"["+(i+1)+"] "+v.title+" — p. "+v.printedPage,url:v.url})),evidence:STAIR_EVIDENCE};
}
