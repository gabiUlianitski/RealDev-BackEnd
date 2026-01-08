const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const pool = require('../db');
const { authenticateToken } = require('../middleware/auth');
const fs = require('fs');
const path = require('path');

const router = express.Router();

// Configure multer for file uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
      'text/csv', // .csv
      'application/csv'
    ];
    if (allowedMimes.includes(file.mimetype) || 
        file.originalname.endsWith('.xlsx') || 
        file.originalname.endsWith('.xls') || 
        file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only Excel (.xlsx, .xls) and CSV files are allowed.'));
    }
  }
});

// Helper function to parse CSV
function parseCSV(buffer) {
  const text = buffer.toString('utf-8');
  const lines = text.split('\n').filter(line => line.trim());
  if (lines.length === 0) return { data: [], headers: [] };
  
  // Try to detect delimiter
  const firstLine = lines[0];
  const delimiter = firstLine.includes(';') ? ';' : (firstLine.includes('\t') ? '\t' : ',');
  
  const headers = lines[0].split(delimiter).map(h => h.trim().replace(/"/g, ''));
  const data = [];
  
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(delimiter).map(v => v.trim().replace(/"/g, ''));
    if (values.length === headers.length) {
      const row = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      data.push(row);
    }
  }
  
  return { data, headers };
}

// Helper function to infer column types
function inferColumnType(values) {
  // Filter out empty values for type inference
  const nonEmptyValues = values.filter(v => v !== '' && v !== null && v !== undefined);
  if (nonEmptyValues.length === 0) return 'TEXT';
  
  // Check if all values are numbers
  const numericCount = nonEmptyValues.filter(v => {
    const num = Number(v);
    return !isNaN(num) && isFinite(num);
  }).length;
  
  if (numericCount === nonEmptyValues.length) {
    // All are numbers - check if integers or decimals
    const hasDecimals = nonEmptyValues.some(v => {
      const num = Number(v);
      return num % 1 !== 0;
    });
    return hasDecimals ? 'NUMERIC' : 'INTEGER';
  }
  
  // Check if dates - be more strict (at least 80% must be valid dates AND not be simple numbers)
  const dateCount = nonEmptyValues.filter(v => {
    // Skip if it's just a number (like "1", "2", etc.)
    const num = Number(v);
    if (!isNaN(num) && isFinite(num) && num.toString() === String(v).trim()) {
      return false; // It's a pure number, not a date
    }
    // Try to parse as date
    const parsed = Date.parse(v);
    if (isNaN(parsed)) return false;
    // Additional check: date should be reasonable (not year 0 or future year > 2100)
    const date = new Date(parsed);
    const year = date.getFullYear();
    return year >= 1900 && year <= 2100;
  }).length;
  
  // Require at least 80% valid dates AND at least 3 date values
  if (dateCount >= Math.max(3, nonEmptyValues.length * 0.8)) {
    return 'DATE';
  }
  
  // Default to text
  return 'TEXT';
}

// Helper function to sanitize table/column names for PostgreSQL
function sanitizeName(name) {
  // Ensure name is a string - handle all edge cases
  if (name === null || name === undefined) {
    name = '';
  } else if (typeof name !== 'string') {
    try {
      name = String(name);
    } catch (e) {
      name = '';
    }
  }
  
  // If still not a string or empty, use default
  if (typeof name !== 'string' || name.trim() === '') {
    name = 'column';
  }
  
  // Replace spaces and special characters with underscores
  return name
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/^[0-9]/, '_$&') // Can't start with number
    .toLowerCase()
    .substring(0, 63); // PostgreSQL identifier limit
}

// Parse file and return tabs/headers without creating table
// Route: POST /api/grid-import/parse
router.post('/parse', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { role } = req.user;
    
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileExtension = req.file.originalname.split('.').pop().toLowerCase();
    
    if (fileExtension === 'csv') {
      // For CSV, parse and return headers
      const parsed = parseCSV(req.file.buffer);
      return res.json({
        fileType: 'csv',
        tabs: [{ name: 'Sheet1', index: 0 }],
        selectedTab: 'Sheet1',
        headers: parsed.headers.map((header, index) => ({
          index,
          name: header,
          selected: true // All selected by default
        })),
        sampleData: parsed.data.slice(0, 5), // First 5 rows for preview
        headerRow: 0 // CSV always uses first row as header
      });
    } else {
      // Parse Excel file
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetNames = workbook.SheetNames;
      
      // If only one sheet, return its data
      if (sheetNames.length === 1) {
        const sheetName = sheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
        
        // Get headers from first row
        const headers = rawData[0] || [];
        const sampleData = rawData.slice(1, 6); // Rows 2-6 for preview
        
        return res.json({
          fileType: 'excel',
          tabs: [{ name: sheetName, index: 0 }],
          selectedTab: sheetName,
          headers: headers.map((header, index) => ({
            index,
            name: header || `Column ${index + 1}`,
            selected: true
          })),
          sampleData: sampleData.map(row => {
            const obj = {};
            headers.forEach((header, idx) => {
              obj[header || `Column ${idx + 1}`] = row[idx] || '';
            });
            return obj;
          }),
          headerRow: 0,
          rawData: rawData.slice(0, 20) // First 20 rows for header row selection
        });
      } else {
        // Multiple sheets - return sheet names only
        return res.json({
          fileType: 'excel',
          tabs: sheetNames.map((name, index) => ({ name, index })),
          selectedTab: null,
          headers: [],
          sampleData: [],
          headerRow: 0
        });
      }
    }
  } catch (error) {
    console.error('Error parsing file:', error);
    res.status(500).json({ 
      error: 'Failed to parse file', 
      details: error.message 
    });
  }
});

// Get headers for a specific Excel sheet
// Route: POST /api/grid-import/parse-sheet
router.post('/parse-sheet', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { role } = req.user;
    const { sheetName, headerRow = 0 } = req.body;
    
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!sheetName) {
      return res.status(400).json({ error: 'Sheet name is required' });
    }

    const fileExtension = req.file.originalname.split('.').pop().toLowerCase();
    
    if (fileExtension === 'csv') {
      const parsed = parseCSV(req.file.buffer);
      return res.json({
        headers: parsed.headers.map((header, index) => ({
          index,
          name: header,
          selected: true
        })),
        sampleData: parsed.data.slice(0, 5),
        headerRow: 0
      });
    } else {
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const worksheet = workbook.Sheets[sheetName];
      
      if (!worksheet) {
        return res.status(404).json({ error: 'Sheet not found' });
      }
      
      const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
      const headerRowIndex = parseInt(headerRow) || 0;
      
      // Get headers from specified row
      const headers = rawData[headerRowIndex] || [];
      const dataStartRow = headerRowIndex + 1;
      const sampleData = rawData.slice(dataStartRow, dataStartRow + 5);
      
      return res.json({
        headers: headers.map((header, index) => ({
          index,
          name: header || `Column ${index + 1}`,
          selected: true
        })),
        sampleData: sampleData.map(row => {
          const obj = {};
          headers.forEach((header, idx) => {
            obj[header || `Column ${idx + 1}`] = row[idx] || '';
          });
          return obj;
        }),
        headerRow: headerRowIndex,
        rawData: rawData.slice(0, 20) // For header row selection
      });
    }
  } catch (error) {
    console.error('Error parsing sheet:', error);
    res.status(500).json({ 
      error: 'Failed to parse sheet', 
      details: error.message 
    });
  }
});

// Import grid from Excel/CSV file (after user confirms selections)
// Route: POST /api/grid-import/import
router.post('/import', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    const { role } = req.user;
    const { 
      tableName, 
      projectId, 
      sheetName, 
      headerRow = 0, 
      selectedColumns: selectedColumnsRaw // Can be string (JSON) or array
    } = req.body;
    
    // Parse selectedColumns if it's a JSON string
    let selectedColumns = [];
    if (selectedColumnsRaw) {
      if (typeof selectedColumnsRaw === 'string') {
        try {
          selectedColumns = JSON.parse(selectedColumnsRaw);
        } catch (e) {
          selectedColumns = [];
        }
      } else if (Array.isArray(selectedColumnsRaw)) {
        selectedColumns = selectedColumnsRaw;
      }
    }
    
    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!tableName) {
      return res.status(400).json({ error: 'Table name is required' });
    }

    // Sanitize table name
    const sanitizedTableName = sanitizeName(tableName);
    // If table name already starts with 'grid_', use it as-is, otherwise add prefix
    const fullTableName = sanitizedTableName.startsWith('grid_') 
      ? sanitizedTableName 
      : `grid_${sanitizedTableName}`;

    let workbook;
    let sheetData;
    let allHeaders = [];
    const headerRowIndex = parseInt(headerRow) || 0;

    // Parse file based on extension
    const fileExtension = req.file.originalname.split('.').pop().toLowerCase();
    
    if (fileExtension === 'csv') {
      // Parse CSV - use headerRow to determine where headers start
      const text = req.file.buffer.toString('utf-8');
      const lines = text.split('\n').filter(line => line.trim());
      const delimiter = lines[0]?.includes(';') ? ';' : (lines[0]?.includes('\t') ? '\t' : ',');
      
      // Get headers from specified row
      allHeaders = lines[headerRowIndex]?.split(delimiter).map(h => h.trim().replace(/"/g, '')) || [];
      
      // Get data starting after header row
      const dataLines = lines.slice(headerRowIndex + 1);
      sheetData = dataLines.map(line => {
        const values = line.split(delimiter).map(v => v.trim().replace(/"/g, ''));
        const row = {};
        allHeaders.forEach((header, index) => {
          row[header] = values[index] || '';
        });
        return row;
      }).filter(row => Object.values(row).some(v => v !== ''));
    } else {
      // Parse Excel
      workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const selectedSheetName = sheetName || workbook.SheetNames[0];
      const worksheet = workbook.Sheets[selectedSheetName];
      
      if (!worksheet) {
        return res.status(400).json({ error: 'Sheet not found' });
      }
      
      // Get raw data with headers
      const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
      
      // Get headers from specified row and ensure they're strings
      const rawHeaders = rawData[headerRowIndex] || [];
      allHeaders = rawHeaders.map((h, idx) => {
        // Convert to string, handle null/undefined/numbers
        if (h === null || h === undefined || h === '') {
          return `Column_${idx + 1}`;
        }
        return String(h).trim() || `Column_${idx + 1}`;
      });
      
      // Get data starting after header row
      const dataRows = rawData.slice(headerRowIndex + 1);
      sheetData = dataRows.map(row => {
        const obj = {};
        allHeaders.forEach((header, idx) => {
          obj[header] = row[idx] || '';
        });
        return obj;
      }).filter(row => Object.values(row).some(v => v !== ''));
    }

    if (allHeaders.length === 0) {
      return res.status(400).json({ error: 'No headers found in file' });
    }

    // Filter headers based on selectedColumns
    let headersToImport = allHeaders;
    if (selectedColumns && selectedColumns.length > 0) {
      // selectedColumns can be array of indices (numbers) or names (strings)
      // Convert all to strings for comparison
      const selectedColumnsStr = selectedColumns.map(col => String(col));
      headersToImport = allHeaders.filter((header, index) => {
        const headerStr = String(header);
        const indexStr = String(index);
        return selectedColumnsStr.includes(indexStr) || selectedColumnsStr.includes(headerStr);
      });
    }

    if (headersToImport.length === 0) {
      return res.status(400).json({ error: 'No columns selected for import' });
    }

    // Infer column types from data
    const columnDefinitions = headersToImport.map((header, idx) => {
      // Ensure header is a string before sanitizing - handle all cases
      let headerStr = '';
      if (header === null || header === undefined) {
        headerStr = `Column_${idx + 1}`;
      } else if (typeof header === 'string') {
        headerStr = header.trim() || `Column_${idx + 1}`;
      } else {
        try {
          headerStr = String(header).trim() || `Column_${idx + 1}`;
        } catch (e) {
          headerStr = `Column_${idx + 1}`;
        }
      }
      const columnName = sanitizeName(headerStr);
      // Use headerStr to access row data (keys in sheetData objects are strings)
      const values = sheetData.map(row => row[headerStr] || row[String(header)]).filter(v => v !== '' && v !== null && v !== undefined);
      const columnType = values.length > 0 ? inferColumnType(values) : 'TEXT';
      
      return {
        name: columnName,
        originalName: headerStr,
        type: columnType
      };
    });

    // Create table in database
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Drop table if exists (optional - you might want to keep existing data)
      await client.query(`DROP TABLE IF EXISTS "${fullTableName}" CASCADE`);

      // Build CREATE TABLE query
      const columnDefs = columnDefinitions.map(col => {
        let pgType = 'TEXT';
        switch (col.type) {
          case 'INTEGER':
            pgType = 'INTEGER';
            break;
          case 'NUMERIC':
            pgType = 'NUMERIC';
            break;
          case 'DATE':
            pgType = 'DATE';
            break;
          default:
            pgType = 'TEXT';
        }
        return `"${col.name}" ${pgType}`;
      });

      // Add standard columns
      columnDefs.push('id SERIAL PRIMARY KEY');
      columnDefs.push('project_id UUID');
      columnDefs.push('created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
      columnDefs.push('updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');

      const createTableQuery = `
        CREATE TABLE "${fullTableName}" (
          ${columnDefs.join(',\n          ')}
        )
      `;

      await client.query(createTableQuery);

      // Insert data if available
      if (sheetData.length > 0) {
        const insertColumns = columnDefinitions.map(col => col.name).join(', ');
        const placeholders = columnDefinitions.map((_, i) => `$${i + 1}`).join(', ');
        
        for (const row of sheetData) {
          const values = columnDefinitions.map(col => {
            const value = row[col.originalName];
            if (value === '' || value === null || value === undefined) {
              return null;
            }
            // Convert based on type
            if (col.type === 'INTEGER' || col.type === 'NUMERIC') {
              const num = Number(value);
              return isNaN(num) ? null : num;
            }
            if (col.type === 'DATE') {
              // Try to parse and format date properly
              const dateValue = new Date(value);
              if (isNaN(dateValue.getTime())) {
                // Invalid date, return null
                return null;
              }
              // Format as YYYY-MM-DD for PostgreSQL
              const year = dateValue.getFullYear();
              const month = String(dateValue.getMonth() + 1).padStart(2, '0');
              const day = String(dateValue.getDate()).padStart(2, '0');
              return `${year}-${month}-${day}`;
            }
            return String(value);
          });
          
          values.push(projectId || null); // project_id
          
          const insertQuery = `
            INSERT INTO "${fullTableName}" (${insertColumns}, project_id)
            VALUES (${placeholders}, $${columnDefinitions.length + 1})
          `;
          
          await client.query(insertQuery, values);
        }
      }

      await client.query('COMMIT');

      // Return table schema and sample data
      const sampleData = sheetData.slice(0, 10); // First 10 rows

      res.json({
        success: true,
        tableName: fullTableName,
        columns: columnDefinitions,
        rowCount: sheetData.length,
        sampleData
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error importing grid:', error);
    res.status(500).json({ 
      error: 'Failed to import grid', 
      details: error.message 
    });
  }
});

// Get grid data
// Route: GET /api/grid-import/:tableName
router.get('/:tableName', authenticateToken, async (req, res) => {
  try {
    const { tableName } = req.params;
    const { projectId } = req.query;
    const { role } = req.user;

    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Sanitize table name
    const sanitizedTableName = sanitizeName(tableName);
    // If table name already starts with 'grid_', use it as-is, otherwise add prefix
    const fullTableName = sanitizedTableName.startsWith('grid_') 
      ? sanitizedTableName 
      : `grid_${sanitizedTableName}`;

    // Get table structure
    const columnsResult = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = $1
      ORDER BY ordinal_position
    `, [fullTableName]);

    if (columnsResult.rows.length === 0) {
      return res.status(404).json({ error: 'Table not found' });
    }

    // Build query
    let query = `SELECT * FROM "${fullTableName}"`;
    const queryParams = [];
    
    if (projectId) {
      query += ` WHERE project_id = $1`;
      queryParams.push(projectId);
    }
    
    query += ` ORDER BY id LIMIT 1000`;

    const dataResult = await pool.query(query, queryParams);

    // Log for debugging
    console.log(`[GET /grid-import/${tableName}] Returning:`, {
      tableName: fullTableName,
      columnCount: columnsResult.rows.length,
      dataRowCount: dataResult.rows.length,
      sampleColumns: columnsResult.rows.slice(0, 3).map(c => c.column_name),
      sampleRowKeys: dataResult.rows[0] ? Object.keys(dataResult.rows[0]) : [],
      sampleRow: dataResult.rows[0]
    });

    res.json({
      tableName: fullTableName,
      columns: columnsResult.rows,
      data: dataResult.rows
    });

  } catch (error) {
    console.error('Error fetching grid data:', error);
    res.status(500).json({ error: 'Failed to fetch grid data' });
  }
});

// Update grid data
// Route: PUT /api/grid-import/:tableName/:id
router.put('/:tableName/:id', authenticateToken, async (req, res) => {
  try {
    const { tableName, id } = req.params;
    const updates = req.body;
    const { role } = req.user;

    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const sanitizedTableName = sanitizeName(tableName);
    // If table name already starts with 'grid_', use it as-is, otherwise add prefix
    const fullTableName = sanitizedTableName.startsWith('grid_') 
      ? sanitizedTableName 
      : `grid_${sanitizedTableName}`;

    // Build update query
    const updateFields = Object.keys(updates).filter(key => 
      key !== 'id' && key !== 'created_at' && key !== 'updated_at'
    );

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const setClause = updateFields.map((field, index) => 
      `${sanitizeName(field)} = $${index + 1}`
    ).join(', ');

    const values = updateFields.map(field => updates[field]);
    values.push(id);

    const query = `
      UPDATE ${fullTableName}
      SET ${setClause}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${values.length}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Row not found' });
    }

    res.json(result.rows[0]);

  } catch (error) {
    console.error('Error updating grid data:', error);
    res.status(500).json({ error: 'Failed to update grid data' });
  }
});

// Insert new row
// Route: POST /api/grid-import/:tableName
router.post('/:tableName', authenticateToken, async (req, res) => {
  try {
    const { tableName } = req.params;
    const rowData = req.body;
    const { role } = req.user;

    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const sanitizedTableName = sanitizeName(tableName);
    // If table name already starts with 'grid_', use it as-is, otherwise add prefix
    const fullTableName = sanitizedTableName.startsWith('grid_') 
      ? sanitizedTableName 
      : `grid_${sanitizedTableName}`;

    // Get table columns
    const columnsResult = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = $1 
      AND column_name NOT IN ('id', 'created_at', 'updated_at')
      ORDER BY ordinal_position
    `, [fullTableName]);

    const columns = columnsResult.rows.map(r => r.column_name);
    const insertColumns = columns.filter(col => rowData.hasOwnProperty(col));
    const values = insertColumns.map(col => rowData[col]);
    const placeholders = insertColumns.map((_, i) => `$${i + 1}`).join(', ');

    const query = `
      INSERT INTO ${fullTableName} (${insertColumns.join(', ')})
      VALUES (${placeholders})
      RETURNING *
    `;

    const result = await pool.query(query, values);
    res.json(result.rows[0]);

  } catch (error) {
    console.error('Error inserting grid row:', error);
    res.status(500).json({ error: 'Failed to insert row' });
  }
});

// Delete table (drop entire table)
// Route: DELETE /api/grid-import/table/:tableName
router.delete('/table/:tableName', authenticateToken, async (req, res) => {
  try {
    const { tableName } = req.params;
    const { role } = req.user;

    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const sanitizedTableName = sanitizeName(tableName);
    // If table name already starts with 'grid_', use it as-is, otherwise add prefix
    const fullTableName = sanitizedTableName.startsWith('grid_') 
      ? sanitizedTableName 
      : `grid_${sanitizedTableName}`;

    // Check if table exists
    const tableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = $1
      )
    `, [fullTableName]);

    if (!tableExists.rows[0].exists) {
      return res.status(404).json({ error: 'Table not found' });
    }

    // Drop the table (CASCADE will also drop dependent objects like indexes, constraints, etc.)
    await pool.query(`DROP TABLE IF EXISTS "${fullTableName}" CASCADE`);

    res.json({ 
      success: true, 
      message: `Table ${fullTableName} dropped successfully` 
    });

  } catch (error) {
    console.error('Error dropping table:', error);
    res.status(500).json({ error: 'Failed to drop table', details: error.message });
  }
});

// Delete row
// Route: DELETE /api/grid-import/:tableName/:id
router.delete('/:tableName/:id', authenticateToken, async (req, res) => {
  try {
    const { tableName, id } = req.params;
    const { role } = req.user;

    if (role !== 'developer' && role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const sanitizedTableName = sanitizeName(tableName);
    // If table name already starts with 'grid_', use it as-is, otherwise add prefix
    const fullTableName = sanitizedTableName.startsWith('grid_') 
      ? sanitizedTableName 
      : `grid_${sanitizedTableName}`;

    const result = await pool.query(
      `DELETE FROM "${fullTableName}" WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Row not found' });
    }

    res.json({ success: true });

  } catch (error) {
    console.error('Error deleting grid row:', error);
    res.status(500).json({ error: 'Failed to delete row' });
  }
});

module.exports = router;
