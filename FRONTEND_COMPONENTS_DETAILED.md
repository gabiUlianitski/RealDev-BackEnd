# Frontend Components - Detailed Breakdown
## Financial Model Implementation Components

---

## 1. Financial Model Form Components

### 1.1 Assumptions Form (`AssumptionsForm.tsx`)

**Purpose:** Main input form for project financial assumptions (matches Excel "Assumptions" sheet)

**Location:** `src/components/financial-model/AssumptionsForm.tsx`

**Sections:**

#### Section A: Project Basics
```typescript
- Project Start Date (DatePicker)
- Project End Date (DatePicker)
- Timeline Selection (Dropdown: "Project start date" or custom)
- Project Name (Text input - already in projects table)
```

#### Section B: Area Measurements
```typescript
- Net Usable Area (sqm) - Numeric input
- Gross Area (sqm) - Numeric input
- Construction Area (sqm) - Numeric input
- Calculated: Total Area (auto-sum)
```

#### Section C: Acquisition Costs
```typescript
- Purchase Price (EUR) - Numeric input
- Notary Fees (EUR) - Numeric input
- Real Estate Tax (EUR) - Numeric input
- Other Acquisition Costs (EUR) - Numeric input
- Calculated: Total Acquisition Cost (auto-sum)
- Calculated: Price per sqm (auto-calculate)
```

#### Section D: Construction Costs
```typescript
- Planning Costs (EUR) - Numeric input
- Renovation/Minor Changes (EUR) - Numeric input
- Project Management (EUR) - Numeric input
- Construction Costs (EUR) - Numeric input
- Contingency (EUR) - Numeric input
- Calculated: Total Construction Cost (auto-sum)
```

#### Section E: Financing Assumptions
```typescript
- Bank Repayment Period (years) - Numeric input
- Interest Rate (%) - Numeric input
- Loan Amount (EUR) - Numeric input
- Equity Amount (EUR) - Numeric input
- Calculated: Total Financing (auto-sum)
```

**Features:**
- ✅ Real-time validation (required fields, numeric ranges)
- ✅ Auto-calculation of totals
- ✅ Save/Cancel buttons
- ✅ Loading states
- ✅ Error handling
- ✅ Form state management (react-hook-form)

**API Integration:**
```typescript
// Save assumptions
PATCH /api/project-financial-model/:projectId
{
  project_start_date: "2025-12-31",
  project_end_date: "2030-12-31",
  purchase_price_eur: 23000000,
  net_usable_area_sqm: 5000,
  financial_model_data: {
    assumptions: {
      acquisition: { ... },
      construction: { ... },
      financing: { ... }
    }
  }
}
```

**Component Structure:**
```tsx
<Card>
  <CardHeader>
    <CardTitle>Project Assumptions</CardTitle>
    <CardDescription>Enter basic project financial assumptions</CardDescription>
  </CardHeader>
  <CardContent>
    <Form>
      <Tabs defaultValue="basics">
        <TabsList>
          <TabsTrigger value="basics">Basics</TabsTrigger>
          <TabsTrigger value="acquisition">Acquisition</TabsTrigger>
          <TabsTrigger value="construction">Construction</TabsTrigger>
          <TabsTrigger value="financing">Financing</TabsTrigger>
        </TabsList>
        {/* Tab content */}
      </Tabs>
    </Form>
  </CardContent>
</Card>
```

---

### 1.2 Timeline Form (`TimelineForm.tsx`)

**Purpose:** Set up quarterly timeline and cost distribution (matches Excel "Timeline" sheet)

**Location:** `src/components/financial-model/TimelineForm.tsx`

**Features:**

#### Timeline Generation
```typescript
- Start Date (from Assumptions)
- End Date (from Assumptions)
- Auto-generate quarterly periods (Q1, Q2, Q3, Q4)
- Display timeline as: [2025-12-31, 2026-03-31, 2026-06-30, ...]
```

#### Cost Distribution Grid
```typescript
Interactive table/grid:
- Rows: Cost categories (Acquisition, Planning, Construction, etc.)
- Columns: Quarterly periods
- Cells: Percentage inputs (0-100%)
- Validation: Each row must sum to 100%
- Visual: Progress bars showing distribution
```

**Component Structure:**
```tsx
<div>
  <div className="mb-4">
    <Label>Timeline Periods</Label>
    <div className="flex gap-2 overflow-x-auto">
      {quarters.map(q => (
        <Badge key={q.date}>{q.label}</Badge>
      ))}
    </div>
  </div>
  
  <Table>
    <TableHeader>
      <TableRow>
        <TableHead>Cost Category</TableHead>
        {quarters.map(q => (
          <TableHead key={q.date}>{q.label}</TableHead>
        ))}
        <TableHead>Total</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {costCategories.map(category => (
        <TableRow key={category}>
          <TableCell>{category}</TableCell>
          {quarters.map(q => (
            <TableCell>
              <Input 
                type="number" 
                min="0" 
                max="100"
                value={distribution[category][q.date]}
                onChange={...}
              />
            </TableCell>
          ))}
          <TableCell>{sum}%</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
</div>
```

**Features:**
- ✅ Auto-generate quarters from start/end dates
- ✅ Percentage validation (0-100%, row sums to 100%)
- ✅ Visual feedback (color coding, progress bars)
- ✅ Drag-to-distribute (optional enhancement)
- ✅ Save distribution to `financial_model_data.timeline`

**API Integration:**
```typescript
PATCH /api/project-financial-model/:projectId
{
  financial_model_data: {
    timeline: {
      quarters: ["2025-12-31", "2026-03-31", ...],
      cost_distribution: {
        acquisition: [100, 0, 0, 0, ...],
        planning: [25, 25, 25, 25, ...],
        construction: [0, 10, 20, 30, 20, 20, 0, ...]
      }
    }
  }
}
```

---

### 1.3 Sensitivity Analysis Form (`SensitivityForm.tsx`)

**Purpose:** Create and manage sensitivity scenarios (matches Excel "Sensitivity" sheet)

**Location:** `src/components/financial-model/SensitivityForm.tsx`

**Features:**

#### Scenario Builder
```typescript
- Scenario Name (Text input)
- Construction Cost Variation (Slider: -20% to +20%)
- Other variable adjustments (optional)
- Save scenario
- Run calculation
- View results (GDC, GDV, ROI impact)
```

#### Scenario Comparison Table
```typescript
Display scenarios side-by-side:
- Base Scenario (0% variation)
- -10% Scenario
- -5% Scenario
- +10% Scenario
- +20% Scenario

Columns:
- Scenario Name
- Construction Cost Variation
- GDC Impact
- GDV Impact
- ROI Impact
- Profit Impact
```

**Component Structure:**
```tsx
<div className="space-y-6">
  <Card>
    <CardHeader>
      <CardTitle>Create New Scenario</CardTitle>
    </CardHeader>
    <CardContent>
      <Form>
        <Input name="scenario_name" label="Scenario Name" />
        <Slider 
          name="construction_cost_var"
          min={-0.2}
          max={0.2}
          step={0.05}
          label="Construction Cost Variation"
        />
        <Button onClick={calculateScenario}>Calculate</Button>
      </Form>
    </CardContent>
  </Card>
  
  <Card>
    <CardHeader>
      <CardTitle>Scenario Comparison</CardTitle>
    </CardHeader>
    <CardContent>
      <Table>
        {/* Scenario comparison table */}
      </Table>
    </CardContent>
  </Card>
</div>
```

**Features:**
- ✅ Slider for cost variations
- ✅ Real-time calculation preview
- ✅ Save multiple scenarios
- ✅ Compare scenarios visually (charts)
- ✅ Export scenario results

**API Integration:**
```typescript
POST /api/project-financial-model/:projectId/calculate
{
  scenario: {
    name: "-10% Construction",
    construction_cost_var: -0.1
  }
}

// Response includes calculated GDC, GDV, ROI
```

---

## 2. Units Table with CRUD (`UnitsTable.tsx`)

**Purpose:** Manage project units/tenants with full CRUD operations (matches Excel "Tenant List" sheet)

**Location:** `src/components/financial-model/UnitsTable.tsx`

### 2.1 Main Table Component

**Features:**

#### Table Columns
```typescript
Columns to display:
1. Tenant Number (sortable)
2. Tenant Name (sortable, searchable)
3. Location (City, Street)
4. Unit Details (Rooms, Area sqm)
5. Rent (Cold, Warm, per sqm)
6. Classification (Badge: free_to_sale, acceptable_rent, to_increase_rent)
7. Market Price (EUR, per sqm)
8. Actions (Edit, Delete)
```

#### Table Features
```typescript
- ✅ Pagination (50/100/200 rows per page)
- ✅ Sorting (all columns)
- ✅ Filtering (by classification, location, rent range)
- ✅ Search (tenant name, number)
- ✅ Bulk selection (checkbox)
- ✅ Export to Excel/CSV
- ✅ Import from Excel/CSV
- ✅ Inline editing (optional)
- ✅ Row expansion (show full details)
```

**Component Structure:**
```tsx
<Card>
  <CardHeader>
    <div className="flex justify-between items-center">
      <div>
        <CardTitle>Project Units</CardTitle>
        <CardDescription>Manage units and tenants</CardDescription>
      </div>
      <div className="flex gap-2">
        <Button onClick={openImportDialog}>
          <Upload className="mr-2 h-4 w-4" />
          Import
        </Button>
        <Button onClick={openAddDialog}>
          <Plus className="mr-2 h-4 w-4" />
          Add Unit
        </Button>
      </div>
    </div>
  </CardHeader>
  <CardContent>
    {/* Filters */}
    <div className="flex gap-2 mb-4">
      <Input placeholder="Search..." />
      <Select>
        <SelectTrigger>
          <SelectValue placeholder="Filter by classification" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          <SelectItem value="free_to_sale">Free to Sale</SelectItem>
          <SelectItem value="acceptable_rent">Acceptable Rent</SelectItem>
          <SelectItem value="to_increase_rent">To Increase Rent</SelectItem>
        </SelectContent>
      </Select>
    </div>
    
    {/* Table */}
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead><Checkbox /></TableHead>
          <TableHead>Tenant #</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Location</TableHead>
          <TableHead>Area (sqm)</TableHead>
          <TableHead>Cold Rent</TableHead>
          <TableHead>Rent/sqm</TableHead>
          <TableHead>Classification</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {units.map(unit => (
          <TableRow key={unit.id}>
            <TableCell><Checkbox /></TableCell>
            <TableCell>{unit.tenant_number}</TableCell>
            <TableCell>{unit.tenant_name}</TableCell>
            <TableCell>{unit.city}, {unit.street}</TableCell>
            <TableCell>{unit.area_sqm}</TableCell>
            <TableCell>{formatCurrency(unit.cold_rent_monthly_eur)}</TableCell>
            <TableCell>{formatCurrency(unit.rent_per_sqm_eur)}</TableCell>
            <TableCell>
              <Badge variant={getClassificationVariant(unit.classification)}>
                {unit.classification}
              </Badge>
            </TableCell>
            <TableCell>
              <Button variant="ghost" size="icon" onClick={() => editUnit(unit)}>
                <Edit className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => deleteUnit(unit.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
    
    {/* Pagination */}
    <div className="flex justify-between items-center mt-4">
      <div>Showing 1-50 of {totalUnits} units</div>
      <Pagination />
    </div>
  </CardContent>
</Card>
```

### 2.2 Add/Edit Unit Dialog (`UnitFormDialog.tsx`)

**Purpose:** Form dialog for creating/editing units

**Location:** `src/components/financial-model/UnitFormDialog.tsx`

**Form Fields:**
```typescript
Section 1: Tenant Information
- Tenant Number (Text)
- Tenant Name (Text, required)
- Postal Code (Text)
- City (Text)
- Street (Text)
- Location (Text) - e.g., "Ground floor", "Apartment 3B"

Section 2: Unit Details
- Rooms (Number)
- Area (sqm) (Number, required)
- Market Price (EUR) (Number, optional)

Section 3: Rent Information
- Cold Rent Monthly (EUR) (Number)
- Utilities Monthly (EUR) (Number)
- Other Costs Monthly (EUR) (Number)
- Calculated: Warm Rent (auto)
- Calculated: Rent per sqm (auto)
- Calculated: Classification (auto)

Section 4: Rent Projections (Optional)
- New Legally Increased Rent (EUR)
- Rent Increase 2026-2028 (EUR)
- Rent Increase 2029-2031 (EUR)
```

**Features:**
- ✅ Form validation
- ✅ Auto-calculation of derived fields
- ✅ Real-time preview of calculations
- ✅ Save/Cancel buttons
- ✅ Loading states

**Component Structure:**
```tsx
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
    <DialogHeader>
      <DialogTitle>{isEdit ? 'Edit Unit' : 'Add Unit'}</DialogTitle>
    </DialogHeader>
    <Form onSubmit={handleSubmit}>
      <Tabs defaultValue="tenant">
        <TabsList>
          <TabsTrigger value="tenant">Tenant Info</TabsTrigger>
          <TabsTrigger value="unit">Unit Details</TabsTrigger>
          <TabsTrigger value="rent">Rent</TabsTrigger>
        </TabsList>
        {/* Tab content */}
      </Tabs>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isLoading}>
          {isEdit ? 'Update' : 'Create'} Unit
        </Button>
      </DialogFooter>
    </Form>
  </DialogContent>
</Dialog>
```

### 2.3 Bulk Import Dialog (`BulkImportDialog.tsx`)

**Purpose:** Import units from Excel/CSV file

**Location:** `src/components/financial-model/BulkImportDialog.tsx`

**Features:**
- ✅ File upload (Excel .xlsx, CSV)
- ✅ Preview imported data
- ✅ Column mapping (map Excel columns to database fields)
- ✅ Validation preview (show errors before import)
- ✅ Import progress indicator
- ✅ Error reporting (which rows failed and why)

**Component Structure:**
```tsx
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Bulk Import Units</DialogTitle>
    </DialogHeader>
    <div className="space-y-4">
      <div>
        <Label>Upload File</Label>
        <Input type="file" accept=".xlsx,.csv" onChange={handleFileUpload} />
        <p className="text-sm text-muted-foreground">
          Supported formats: Excel (.xlsx), CSV (.csv)
        </p>
      </div>
      
      {previewData && (
        <div>
          <Label>Preview (first 5 rows)</Label>
          <Table>
            {/* Preview table */}
          </Table>
        </div>
      )}
      
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>Validation Errors</AlertTitle>
          <AlertDescription>
            <ul>
              {errors.map((error, i) => (
                <li key={i}>Row {error.row}: {error.message}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
      
      <DialogFooter>
        <Button onClick={handleImport} disabled={!previewData || errors.length > 0}>
          Import {previewData?.length || 0} Units
        </Button>
      </DialogFooter>
    </div>
  </DialogContent>
</Dialog>
```

**API Integration:**
```typescript
POST /api/project-units/:projectId/bulk-import
{
  units: [
    {
      tenant_number: "001",
      tenant_name: "John Doe",
      area_sqm: 75.5,
      cold_rent_monthly_eur: 850,
      // ... other fields
    },
    // ... more units
  ]
}
```

---

## 3. Multi-Step Wizard for Project Creation (`ProjectFinancialWizard.tsx`)

**Purpose:** Guide users through creating a project with financial model (9 steps matching Excel sheets)

**Location:** `src/pages/ProjectFinancialWizard.tsx` or `src/components/financial-model/ProjectFinancialWizard.tsx`

### 3.1 Wizard Structure

**Steps Overview:**
```typescript
Step 1: Project Basics (Assumptions - Basic Info)
Step 2: Acquisition & Costs (Assumptions - Financial)
Step 3: Timeline Setup (Timeline)
Step 4: Units/Tenants (Tenant List)
Step 5: Rent Subsidies (Mietzuschuss)
Step 6: Rent Summary (Rent Breakdown)
Step 7: Financial Calculations (Calculations - Read-only with controls)
Step 8: Sensitivity Analysis (Sensitivity)
Step 9: Summary & Review (Summary)
```

### 3.2 Wizard Component Structure

```tsx
<Card className="w-full max-w-6xl mx-auto">
  <CardHeader>
    <div className="flex items-center justify-between">
      <div>
        <CardTitle>Create Project Financial Model</CardTitle>
        <CardDescription>Step {currentStep} of {totalSteps}</CardDescription>
      </div>
      <Progress value={(currentStep / totalSteps) * 100} className="w-64" />
    </div>
  </CardHeader>
  
  <CardContent>
    {/* Step Indicator */}
    <div className="flex justify-between mb-8">
      {steps.map((step, index) => (
        <div key={step.id} className="flex items-center">
          <div className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center",
            index < currentStep && "bg-primary text-primary-foreground",
            index === currentStep && "bg-primary text-primary-foreground ring-2 ring-primary",
            index > currentStep && "bg-muted text-muted-foreground"
          )}>
            {index < currentStep ? <Check className="h-5 w-5" /> : index + 1}
          </div>
          {index < steps.length - 1 && (
            <div className={cn(
              "w-24 h-1 mx-2",
              index < currentStep ? "bg-primary" : "bg-muted"
            )} />
          )}
        </div>
      ))}
    </div>
    
    {/* Step Content */}
    <AnimatePresence mode="wait">
      <motion.div
        key={currentStep}
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
      >
        {renderStepContent()}
      </motion.div>
    </AnimatePresence>
    
    {/* Navigation */}
    <div className="flex justify-between mt-8">
      <Button 
        variant="outline" 
        onClick={previousStep}
        disabled={currentStep === 1}
      >
        <ChevronLeft className="mr-2 h-4 w-4" />
        Previous
      </Button>
      
      {currentStep < totalSteps ? (
        <Button onClick={nextStep}>
          Next
          <ChevronRight className="ml-2 h-4 w-4" />
        </Button>
      ) : (
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Project'}
        </Button>
      )}
    </div>
  </CardContent>
</Card>
```

### 3.3 Step-by-Step Details

#### Step 1: Project Basics
```typescript
Components: AssumptionsForm (Section A only)
Fields:
- Project name
- Project start date
- Project end date
- Location (city, state, country)
- Basic area measurements

Validation:
- All fields required
- Dates must be valid
- Start date < End date
```

#### Step 2: Acquisition & Costs
```typescript
Components: AssumptionsForm (Sections B, C, D)
Fields:
- Purchase price
- Acquisition costs breakdown
- Construction costs breakdown
- Area calculations

Validation:
- Numeric fields must be >= 0
- Totals calculated automatically
```

#### Step 3: Timeline Setup
```typescript
Components: TimelineForm
Features:
- Auto-generate quarters from dates
- Set cost distribution percentages
- Visual timeline display

Validation:
- Each cost category row sums to 100%
- All percentages between 0-100
```

#### Step 4: Units/Tenants
```typescript
Components: UnitsTable, UnitFormDialog
Features:
- Add/edit/delete units
- Bulk import option
- Table with filters and search

Validation:
- Area > 0
- At least one unit required (or allow skipping)
```

#### Step 5: Rent Subsidies
```typescript
Components: RentSubsidyForm (similar to UnitsTable but focused on subsidies)
Features:
- Link to units
- Set subsidy amounts
- Project rent increases (15% for 2026-2028, 2029-2031)

Validation:
- Subsidy amounts >= 0
- Rent increases valid percentages
```

#### Step 6: Rent Summary
```typescript
Components: RentBreakdownCards
Features:
- Display aggregated rent data
- Summary cards (Current rent, New rent, Subsidies)
- Allow adjustments if needed

Read-only with optional edits
```

#### Step 7: Financial Calculations
```typescript
Components: CalculationsView
Features:
- Display calculated cash flows
- Show IRR, ROI
- Investment phase summary
- Operational phase summary
- Trigger recalculation button

Read-only (calculated automatically)
```

#### Step 8: Sensitivity Analysis
```typescript
Components: SensitivityForm
Features:
- Create scenarios
- Compare scenarios
- Visual charts/graphs

Optional step (can skip)
```

#### Step 9: Summary & Review
```typescript
Components: SummaryDashboard
Features:
- Review all entered data
- Key metrics display (GDC, GDV, ROI)
- Final validation
- Save project button

All data read-only, final confirmation
```

### 3.4 Wizard State Management

```typescript
// Use React Context or Zustand for wizard state
interface WizardState {
  projectId: string | null;
  currentStep: number;
  formData: {
    assumptions: AssumptionsData;
    timeline: TimelineData;
    units: UnitData[];
    rentSubsidies: RentSubsidyData[];
    sensitivity: SensitivityScenario[];
  };
  validation: {
    [step: number]: boolean; // Step validation status
  };
  isDirty: boolean; // Has unsaved changes
}

// Save progress automatically or on step change
// Allow users to resume later
```

---

## 4. Calculation Display Components

### 4.1 Calculations View (`CalculationsView.tsx`)

**Purpose:** Display calculated financial metrics (matches Excel "Calculations" sheet)

**Location:** `src/components/financial-model/CalculationsView.tsx`

**Sections:**

#### Section 1: Investment Phase Summary
```typescript
Display:
- Total Acquisition Cost
- Total Planning Cost
- Total Construction Cost
- Total Investment Phase Cost
- Timeline breakdown (by quarter)
```

#### Section 2: Operational Phase Summary
```typescript
Display:
- Total Rental Income (by quarter)
- Operating Expenses (by quarter)
- Net Operating Income (by quarter)
- Cash Flow (by quarter)
```

#### Section 3: Financial Metrics
```typescript
Display:
- Gross Development Cost (GDC)
- Gross Development Value (GDV)
- Profit Before Tax
- ROI Percentage
- IRR (Internal Rate of Return)
- Payback Period
```

#### Section 4: Cash Flow Chart
```typescript
Visualization:
- Line chart showing cash flow over time
- X-axis: Quarters/Dates
- Y-axis: Amount (EUR)
- Highlight: Positive (green), Negative (red)
- Tooltip: Show details on hover
```

**Component Structure:**
```tsx
<div className="space-y-6">
  {/* Investment Phase */}
  <Card>
    <CardHeader>
      <CardTitle>Investment Phase</CardTitle>
    </CardHeader>
    <CardContent>
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Acquisition" value={acquisitionCost} />
        <StatCard label="Planning" value={planningCost} />
        <StatCard label="Construction" value={constructionCost} />
        <StatCard label="Total" value={totalInvestment} variant="primary" />
      </div>
      <TimelineChart data={investmentTimeline} />
    </CardContent>
  </Card>
  
  {/* Operational Phase */}
  <Card>
    <CardHeader>
      <CardTitle>Operational Phase</CardTitle>
    </CardHeader>
    <CardContent>
      <CashFlowTable data={operationalData} />
    </CardContent>
  </Card>
  
  {/* Financial Metrics */}
  <Card>
    <CardHeader>
      <CardTitle>Financial Metrics</CardTitle>
    </CardHeader>
    <CardContent>
      <div className="grid grid-cols-3 gap-4">
        <MetricCard 
          label="GDC" 
          value={gdc} 
          format="currency"
          description="Gross Development Cost"
        />
        <MetricCard 
          label="GDV" 
          value={gdv} 
          format="currency"
          description="Gross Development Value"
        />
        <MetricCard 
          label="ROI" 
          value={roi} 
          format="percentage"
          description="Return on Investment"
        />
        <MetricCard 
          label="IRR" 
          value={irr} 
          format="percentage"
          description="Internal Rate of Return"
        />
        <MetricCard 
          label="Profit" 
          value={profit} 
          format="currency"
          variant={profit >= 0 ? "success" : "destructive"}
        />
        <MetricCard 
          label="Payback" 
          value={paybackPeriod} 
          format="text"
          description="Years"
        />
      </div>
    </CardContent>
  </Card>
  
  {/* Cash Flow Chart */}
  <Card>
    <CardHeader>
      <CardTitle>Cash Flow Over Time</CardTitle>
    </CardHeader>
    <CardContent>
      <LineChart data={cashFlowData} />
    </CardContent>
  </Card>
  
  {/* Recalculate Button */}
  <div className="flex justify-end">
    <Button onClick={triggerRecalculation} disabled={isCalculating}>
      {isCalculating ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Calculating...
        </>
      ) : (
        <>
          <RefreshCw className="mr-2 h-4 w-4" />
          Recalculate
        </>
      )}
    </Button>
  </div>
</div>
```

**Features:**
- ✅ Read-only display (calculated values)
- ✅ Trigger recalculation button
- ✅ Loading states during calculation
- ✅ Charts/visualizations
- ✅ Export to PDF/Excel
- ✅ Print-friendly view

**API Integration:**
```typescript
// Get calculated values
GET /api/project-financial-model/:projectId
// Response includes calculated fields: gdc_eur, gdv_eur, roi_percent, etc.

// Trigger recalculation
POST /api/project-financial-model/:projectId/calculate
// Backend recalculates and returns updated values
```

### 4.2 Summary Dashboard (`SummaryDashboard.tsx`)

**Purpose:** High-level project financial summary (matches Excel "Summary" sheet)

**Location:** `src/components/financial-model/SummaryDashboard.tsx`

**Sections:**

#### Key Metrics Cards
```typescript
Display:
- Gross Development Cost (GDC) - Large card
- Gross Development Value (GDV) - Large card
- Profit Before Tax - Large card (green if positive, red if negative)
- ROI Percentage - Large card
- Per sqm calculations
```

#### Project Summary Table
```typescript
Table showing:
- Cost Category | Total (EUR) | Percentage | Per sqm
- Acquisition | 23,000,000 | 92% | 4,600
- Planning | 500,000 | 2% | 100
- Construction | 1,500,000 | 6% | 300
- Total | 25,000,000 | 100% | 5,000
```

#### Investor Summary
```typescript
Display:
- Total Investment (EUR)
- Investor Share (%)
- Expected Return (EUR)
- Expected ROI (%)
```

**Component Structure:**
```tsx
<div className="space-y-6">
  {/* Key Metrics */}
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
    <MetricCard 
      label="Gross Development Cost"
      value={gdc}
      format="currency"
      icon={DollarSign}
      trend={null}
    />
    <MetricCard 
      label="Gross Development Value"
      value={gdv}
      format="currency"
      icon={TrendingUp}
      trend="up"
    />
    <MetricCard 
      label="Profit Before Tax"
      value={profit}
      format="currency"
      icon={Profit}
      variant={profit >= 0 ? "success" : "destructive"}
    />
    <MetricCard 
      label="ROI"
      value={roi}
      format="percentage"
      icon={Target}
    />
  </div>
  
  {/* Summary Table */}
  <Card>
    <CardHeader>
      <CardTitle>Cost Breakdown</CardTitle>
    </CardHeader>
    <CardContent>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Category</TableHead>
            <TableHead className="text-right">Total (EUR)</TableHead>
            <TableHead className="text-right">Percentage</TableHead>
            <TableHead className="text-right">Per sqm</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {costBreakdown.map(item => (
            <TableRow key={item.category}>
              <TableCell>{item.category}</TableCell>
              <TableCell className="text-right">{formatCurrency(item.total)}</TableCell>
              <TableCell className="text-right">{item.percentage}%</TableCell>
              <TableCell className="text-right">{formatCurrency(item.perSqm)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
  
  {/* Investor Summary */}
  <Card>
    <CardHeader>
      <CardTitle>Investor Summary</CardTitle>
    </CardHeader>
    <CardContent>
      {/* Investor metrics */}
    </CardContent>
  </Card>
</div>
```

**Features:**
- ✅ Visual metric cards
- ✅ Color-coded (green for positive, red for negative)
- ✅ Responsive grid layout
- ✅ Export/Print options
- ✅ Share functionality

---

## 📦 Component Dependencies

### Required Libraries
```json
{
  "react-hook-form": "^7.x",
  "@tanstack/react-table": "^8.x",
  "recharts": "^2.x",
  "date-fns": "^2.x",
  "zod": "^3.x", // For validation
  "sonner": "^1.x", // For toast notifications
  "framer-motion": "^10.x" // For wizard animations
}
```

### UI Components Needed
- Form components (Input, Select, DatePicker, etc.)
- Table components
- Card components
- Dialog/Modal components
- Progress indicators
- Charts (Line, Bar, Pie)
- Badges, Buttons, etc.

---

## 🔄 Data Flow

```
User Input → Form Component → API Call → Backend → Database
                                                      ↓
User View ← Display Component ← API Response ← Backend ← Database
```

**State Management:**
- Use React Query for server state
- Use React Hook Form for form state
- Use Zustand/Context for wizard state (optional)

---

## 📝 Implementation Priority

### Phase 1 (MVP):
1. ✅ UnitsTable with basic CRUD
2. ✅ AssumptionsForm (basic fields)
3. ✅ SummaryDashboard (read-only)

### Phase 2:
4. TimelineForm
5. CalculationsView
6. UnitFormDialog enhancements

### Phase 3:
7. Multi-step wizard
8. Sensitivity analysis
9. Bulk import
10. Advanced visualizations

---

This detailed breakdown should give you a clear roadmap for implementing each component!
