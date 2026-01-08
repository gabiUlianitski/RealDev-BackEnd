# Excel to Form Field Mapping

## Basics Tab Mapping

### Timeline Section (Excel) → Form Fields

| Excel Field | Form Field | Database Column | Notes |
|------------|------------|-----------------|-------|
| Project start date | Project Start Date | `project_start_date` | ✓ Already mapped |
| Construction/reconstruction start date | Construction Start Date | `financial_model_data.timeline.construction_start_date` | NEW - Add to form |
| Commissioning date | Commissioning Date | `financial_model_data.timeline.commissioning_date` | NEW - Add to form (could also be project_end_date) |
| Rental start date | Rental Start Date | `financial_model_data.timeline.rental_start_date` | NEW - Add to form |
| Rental stop date | Rental Stop Date | `financial_model_data.timeline.rental_stop_date` | NEW - Add to form |
| Sales start date | Sales Start Date | `financial_model_data.timeline.sales_start_date` | NEW - Add to form |
| Sales end date | Sales End Date | `financial_model_data.timeline.sales_end_date` | NEW - Add to form |
| Project end date | Project End Date | `project_end_date` | ✓ Already mapped |

### General Construction Information (Excel) → Form Fields

| Excel Field | Form Field | Database Column | Notes |
|------------|------------|-----------------|-------|
| Project type | Project Type | `financial_model_data.assumptions.project_type` | NEW - Dropdown: "Renovation or minor changes", "New construction", etc. |
| Land area, sqm | Land Area (sqm) | `financial_model_data.assumptions.land_area_sqm` | NEW - Add to form |
| GBA, sqm | Gross Building Area (sqm) | `gross_area_sqm` | ✓ Already mapped (but needs to be GBA) |
| Total living area, sqm | Total Living Area (sqm) | `financial_model_data.assumptions.total_living_area_sqm` | NEW - Add to form |
| Number of living units | Number of Living Units | `financial_model_data.assumptions.num_living_units` | NEW - Add to form |
| Total commercial area, sqm | Total Commercial Area (sqm) | `financial_model_data.assumptions.total_commercial_area_sqm` | NEW - Add to form |
| Number of commercial units | Number of Commercial Units | `financial_model_data.assumptions.num_commercial_units` | NEW - Add to form |
| Total parking lots | Total Parking Lots | `financial_model_data.assumptions.total_parking_lots` | NEW - Add to form |
| Total garages | Total Garages | `financial_model_data.assumptions.total_garages` | NEW - Add to form |
| Net usable area, sqm | Net Usable Area (sqm) | `net_usable_area_sqm` | ✓ Already mapped |
| Construction Area | Construction Area (sqm) | `construction_area_sqm` | ✓ Already mapped (but may need clarification) |

### Cost Budget Breakdown (Excel) → Form Fields

**Acquisition Section:**
- Purchase price (EUR) → Already in Acquisition tab ✓
- Related costs (% of purchase price) → Need to add breakdown:
  - Notary fees (%)
  - Land register (%)
  - Brokerage fees (%)
  - Taxes (%)

**Planning Section:**
- Planning (EUR per sqm) → Already in Construction tab ✓
- Surveys (EUR per sqm) → NEW - Add to form
- Design, approvals (EUR per sqm) → NEW - Add to form

**Due Diligence Section:**
- Due Diligence and other costs (EUR per sqm) → NEW - Add to form

**Renovation Section:**
- Renovation or minor changes (EUR per sqm) → Already in Construction tab ✓

## Implementation Plan

1. **Update Database Schema** (if needed):
   - Most new fields will go into `financial_model_data` JSONB column
   - No new columns needed (already have `gross_area_sqm`, `net_usable_area_sqm`, `construction_area_sqm`)

2. **Update AssumptionsForm Component**:
   - Add Timeline section with all 7 date fields
   - Add General Construction Information section with:
     - Project Type dropdown
     - All area fields (Land, GBA, Total Living, Total Commercial, Net Usable, Construction)
     - All unit counts (Living Units, Commercial Units, Parking Lots, Garages)
   - Update Acquisition tab to include cost breakdown percentages
   - Update Construction tab to include Surveys, Design/Approvals, Due Diligence

3. **Calculations**:
   - Net usable area = Total living area + Total commercial area (if not manually entered)
   - Total Area = Net usable area + Gross area (current calculation)
   - Purchase price per sqm = Purchase price / Net usable area
   - Related costs EUR = Sum of (Notary fees % + Brokerage fees % + Taxes %) * Purchase price
