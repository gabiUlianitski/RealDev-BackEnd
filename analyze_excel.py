"""
Excel Analysis Script for Finmodel Gaggenau.xlsx
Analyzes structure, sheets, fields, formulas, and data types
"""

import openpyxl
from openpyxl import load_workbook
import json
from collections import defaultdict

def analyze_excel(file_path):
    """Analyze Excel file structure and content"""
    
    print(f"\n{'='*60}")
    print(f"Analyzing: {file_path}")
    print(f"{'='*60}\n")
    
    try:
        wb = load_workbook(file_path, data_only=False)  # False to see formulas
        wb_data = load_workbook(file_path, data_only=True)  # True to see calculated values
        
        analysis = {
            'file_name': file_path,
            'sheets': [],
            'total_sheets': len(wb.sheetnames),
            'sheet_names': wb.sheetnames
        }
        
        print(f"Total Sheets: {len(wb.sheetnames)}")
        print(f"Sheet Names: {', '.join(wb.sheetnames)}\n")
        
        for sheet_name in wb.sheetnames:
            print(f"\n{'-'*60}")
            print(f"SHEET: {sheet_name}")
            print(f"{'-'*60}")
            
            ws = wb[sheet_name]
            ws_data = wb_data[sheet_name]
            
            sheet_info = {
                'name': sheet_name,
                'max_row': ws.max_row,
                'max_column': ws.max_column,
                'has_data': ws.max_row > 1,
                'structure': analyze_sheet_structure(ws, ws_data),
                'input_fields': [],
                'calculated_fields': [],
                'formulas': [],
                'data_types': {}
            }
            
            # Analyze cells
            input_fields, calculated_fields, formulas = analyze_cells(ws, ws_data)
            sheet_info['input_fields'] = input_fields
            sheet_info['calculated_fields'] = calculated_fields
            sheet_info['formulas'] = formulas
            
            # Identify data structure
            sheet_info['structure'] = identify_structure(ws, ws_data)
            
            analysis['sheets'].append(sheet_info)
            
            # Print summary
            print(f"  Rows: {ws.max_row}, Columns: {ws.max_column}")
            print(f"  Input Fields: {len(input_fields)}")
            print(f"  Calculated Fields: {len(calculated_fields)}")
            print(f"  Formulas Found: {len(formulas)}")
            
            if input_fields:
                print(f"\n  [INPUT] Input Fields:")
                for field in input_fields[:10]:  # Show first 10
                    print(f"    - {field['cell']}: {field['label']} ({field['value']})")
                if len(input_fields) > 10:
                    print(f"    ... and {len(input_fields) - 10} more")
            
            if calculated_fields:
                print(f"\n  [CALC] Calculated Fields:")
                for field in calculated_fields[:10]:  # Show first 10
                    print(f"    - {field['cell']}: {field['label']} = {field['formula']}")
                if len(calculated_fields) > 10:
                    print(f"    ... and {len(calculated_fields) - 10} more")
        
        # Save analysis to JSON
        output_file = 'excel_analysis.json'
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(analysis, f, indent=2, default=str, ensure_ascii=False)
        
        print(f"\n{'='*60}")
        print(f"[SUCCESS] Analysis complete! Results saved to: {output_file}")
        print(f"{'='*60}\n")
        
        return analysis
        
    except Exception as e:
        print(f"\n[ERROR] Error analyzing Excel: {e}")
        import traceback
        traceback.print_exc()
        return None

def analyze_sheet_structure(ws, ws_data):
    """Analyze the structure of a sheet"""
    structure = {
        'has_headers': False,
        'header_row': None,
        'data_start_row': None,
        'column_labels': {}
    }
    
    # Check first few rows for headers
    for row_idx in range(1, min(6, ws.max_row + 1)):
        row = list(ws.iter_rows(min_row=row_idx, max_row=row_idx, values_only=True))
        if row:
            non_empty = [cell for cell in row[0] if cell is not None and str(cell).strip()]
            if len(non_empty) > 3:  # Likely header row
                structure['has_headers'] = True
                structure['header_row'] = row_idx
                structure['data_start_row'] = row_idx + 1
                break
    
    return structure

def analyze_cells(ws, ws_data):
    """Analyze cells to identify inputs vs calculations"""
    input_fields = []
    calculated_fields = []
    formulas = []
    
    # Sample cells (check first 100 rows and columns)
    max_check = min(100, ws.max_row)
    max_col_check = min(50, ws.max_column)
    
    for row in range(1, max_check + 1):
        for col in range(1, max_col_check + 1):
            cell = ws.cell(row, col)
            cell_data = ws_data.cell(row, col)
            
            # Skip empty cells
            if cell.value is None and cell_data.value is None:
                continue
            
            cell_ref = cell.coordinate
            value = cell_data.value if cell_data.value is not None else cell.value
            
            # Check if cell has formula
            if cell.data_type == 'f':  # Formula
                formula = cell.value
                formulas.append({
                    'cell': cell_ref,
                    'formula': str(formula),
                    'result': value
                })
                
                # Try to extract label from nearby cells
                label = get_label(ws_data, row, col)
                
                calculated_fields.append({
                    'cell': cell_ref,
                    'label': label,
                    'formula': str(formula),
                    'result': value,
                    'row': row,
                    'col': col
                })
            else:
                # Input field (no formula)
                label = get_label(ws_data, row, col)
                
                input_fields.append({
                    'cell': cell_ref,
                    'label': label,
                    'value': value,
                    'row': row,
                    'col': col,
                    'data_type': type(value).__name__
                })
    
    return input_fields, calculated_fields, formulas

def get_label(ws_data, row, col):
    """Try to find a label for a cell (check left and above)"""
    # Check cell to the left
    if col > 1:
        left_cell = ws_data.cell(row, col - 1)
        if left_cell.value and isinstance(left_cell.value, str):
            return str(left_cell.value).strip()
    
    # Check cell above
    if row > 1:
        above_cell = ws_data.cell(row - 1, col)
        if above_cell.value and isinstance(above_cell.value, str):
            return str(above_cell.value).strip()
    
    return f"Cell {ws_data.cell(row, col).coordinate}"

def identify_structure(ws, ws_data):
    """Identify if sheet has table structure, forms, or mixed"""
    structure_type = 'unknown'
    details = {}
    
    # Check for table-like structure (headers + data rows)
    first_row = list(ws_data.iter_rows(min_row=1, max_row=1, values_only=True))[0]
    non_empty_first_row = [str(cell).strip() for cell in first_row if cell is not None]
    
    if len(non_empty_first_row) > 3:
        structure_type = 'table'
        details['header_count'] = len(non_empty_first_row)
        details['likely_headers'] = non_empty_first_row[:10]
    
    # Check for form-like structure (labels + values)
    label_value_pairs = 0
    for row in range(1, min(20, ws.max_row + 1)):
        row_data = list(ws_data.iter_rows(min_row=row, max_row=row, values_only=True))[0]
        if len([c for c in row_data if c is not None]) == 2:
            label_value_pairs += 1
    
    if label_value_pairs > 5:
        structure_type = 'form'
        details['label_value_pairs'] = label_value_pairs
    
    return {
        'type': structure_type,
        'details': details
    }

if __name__ == '__main__':
    excel_file = r'C:\python\RealDev-BackEnd\Finmodel Gaggenau.xlsx'
    analysis = analyze_excel(excel_file)
    
    # Print recommendations
    if analysis:
        print("\n" + "="*60)
        print("IMPLEMENTATION RECOMMENDATIONS")
        print("="*60)
        
        print(f"\n1. NUMBER OF TABS/PAGES NEEDED: {analysis['total_sheets']}")
        print(f"   Sheets: {', '.join(analysis['sheet_names'])}")
        
        print(f"\n2. DATABASE STRUCTURE:")
        print(f"   - Consider creating separate tables for each major sheet")
        print(f"   - Or use JSONB columns in projects table for flexible data")
        
        print(f"\n3. INPUT FIELDS SUMMARY:")
        total_inputs = sum(len(s['input_fields']) for s in analysis['sheets'])
        print(f"   Total input fields across all sheets: {total_inputs}")
        
        print(f"\n4. CALCULATED FIELDS SUMMARY:")
        total_calc = sum(len(s['calculated_fields']) for s in analysis['sheets'])
        print(f"   Total calculated fields: {total_calc}")
        print(f"   These should be computed on the backend or frontend")
        
        print(f"\n5. NEXT STEPS:")
        print(f"   - Review excel_analysis.json for detailed breakdown")
        print(f"   - Map input fields to database columns")
        print(f"   - Implement calculation logic")
        print(f"   - Create multi-step form matching Excel structure")
