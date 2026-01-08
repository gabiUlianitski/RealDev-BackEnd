/**
 * AI Routes - Document parsing and project data extraction
 */

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticateToken } = require('../middleware/auth');
const { parseDocument } = require('../services/document-parser');
const { extractProjectData, generateProjectSummary, validateExtractedData } = require('../services/ai-service');
const { SUPPORTED_FORMATS, MAX_FILE_SIZE } = require('../config/ai');
const pool = require('../db');

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (SUPPORTED_FORMATS.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file format. Supported: ${SUPPORTED_FORMATS.join(', ')}`));
    }
  }
});

/**
 * POST /ai/parse-document
 * Upload and parse a document, extract project data using AI
 */
router.post('/parse-document', authenticateToken, upload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No document uploaded' });
    }

    console.log(`Processing document: ${req.file.originalname}`);

    // Step 1: Parse the document to extract text
    const parseResult = await parseDocument(req.file.path);
    
    if (!parseResult.success) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ 
        error: 'Failed to parse document', 
        details: parseResult.error 
      });
    }

    console.log(`Document parsed successfully. Text length: ${parseResult.text.length}`);

    // Step 2: Use AI to extract structured project data
    const extractionResult = await extractProjectData(parseResult.text, parseResult.documentType);
    
    if (!extractionResult.success) {
      fs.unlinkSync(req.file.path);
      return res.status(500).json({ 
        error: 'AI extraction failed', 
        details: extractionResult.error 
      });
    }

    // Step 3: Validate extracted data
    const validation = validateExtractedData(extractionResult.data);

    // Step 4: Generate summary
    const summary = await generateProjectSummary(extractionResult.data);

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      document: {
        fileName: req.file.originalname,
        documentType: parseResult.documentType,
        textLength: parseResult.text.length
      },
      extractedData: extractionResult.data,
      validation: validation,
      summary: summary
    });

  } catch (error) {
    console.error('Document processing error:', error);
    
    // Clean up uploaded file if it exists
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({ error: 'Failed to process document', details: error.message });
  }
});

/**
 * POST /ai/create-project-from-document
 * Create a new project from extracted document data
 */
router.post('/create-project-from-document', authenticateToken, async (req, res) => {
  try {
    const { extractedData, createUnits = false } = req.body;
    const developerId = req.user.id;

    if (!extractedData || !extractedData.project) {
      return res.status(400).json({ error: 'No extracted data provided' });
    }

    const { project, financials, cost_breakdown, revenue_breakdown, funding_sources, timeline } = extractedData;

    // Start transaction
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Create the project
      const projectResult = await client.query(`
        INSERT INTO projects (
          developer_id, name, description, address, city, country,
          project_type, status, total_units, total_area_sqm, land_area_sqm,
          floors, planned_start_date, planned_end_date, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW(), NOW())
        RETURNING id
      `, [
        developerId,
        project.name || 'Imported Project',
        project.description,
        project.address,
        project.city,
        project.country || 'Germany',
        project.project_type || 'residential',
        project.status || 'planning',
        project.total_units,
        project.total_area_sqm,
        project.land_area_sqm,
        project.floors,
        project.planned_start_date,
        project.planned_end_date
      ]);

      const projectId = projectResult.rows[0].id;

      // Create financial model data
      const financialModelData = {
        financials: financials || {},
        cost_breakdown: cost_breakdown || [],
        revenue_breakdown: revenue_breakdown || [],
        funding_sources: funding_sources || [],
        timeline: timeline || [],
        imported_at: new Date().toISOString(),
        import_source: 'ai_document_extraction'
      };

      // Check if project_financial_model table exists and insert
      await client.query(`
        INSERT INTO project_financial_models (project_id, financial_model_data, created_at, updated_at)
        VALUES ($1, $2, NOW(), NOW())
        ON CONFLICT (project_id) DO UPDATE SET
          financial_model_data = $2,
          updated_at = NOW()
      `, [projectId, JSON.stringify(financialModelData)]);

      // Create units if requested and revenue breakdown has unit info
      if (createUnits && revenue_breakdown && revenue_breakdown.length > 0) {
        for (const unitType of revenue_breakdown) {
          const count = unitType.count || 1;
          for (let i = 0; i < count; i++) {
            await client.query(`
              INSERT INTO units (
                project_id, unit_number, unit_type, area_sqm, list_price_eur, status, created_at, updated_at
              ) VALUES ($1, $2, $3, $4, $5, 'available', NOW(), NOW())
            `, [
              projectId,
              `${unitType.unit_type}-${i + 1}`,
              unitType.unit_type,
              unitType.area_sqm,
              unitType.price_per_unit_eur
            ]);
          }
        }
      }

      await client.query('COMMIT');

      res.status(201).json({
        success: true,
        projectId: projectId,
        message: 'Project created successfully from document',
        project: {
          id: projectId,
          name: project.name
        }
      });

    } catch (dbError) {
      await client.query('ROLLBACK');
      throw dbError;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error creating project from document:', error);
    res.status(500).json({ error: 'Failed to create project', details: error.message });
  }
});

/**
 * POST /ai/update-financial-model
 * Update an existing project's financial model with extracted data
 */
router.post('/update-financial-model/:projectId', authenticateToken, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { extractedData, mergeMode = 'replace' } = req.body;
    const userId = req.user.id;

    if (!extractedData) {
      return res.status(400).json({ error: 'No extracted data provided' });
    }

    // Verify user owns this project
    const projectCheck = await pool.query(
      'SELECT id FROM projects WHERE id = $1 AND developer_id = $2',
      [projectId, userId]
    );

    if (projectCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Not authorized to update this project' });
    }

    // Get existing financial model data
    const existingResult = await pool.query(
      'SELECT financial_model_data FROM project_financial_models WHERE project_id = $1',
      [projectId]
    );

    let newData;
    if (mergeMode === 'merge' && existingResult.rows.length > 0) {
      // Merge with existing data
      const existingData = existingResult.rows[0].financial_model_data || {};
      newData = deepMerge(existingData, extractedData);
    } else {
      // Replace
      newData = extractedData;
    }

    // Add metadata
    newData.last_ai_update = new Date().toISOString();
    newData.import_source = 'ai_document_extraction';

    // Update or insert
    await pool.query(`
      INSERT INTO project_financial_models (project_id, financial_model_data, created_at, updated_at)
      VALUES ($1, $2, NOW(), NOW())
      ON CONFLICT (project_id) DO UPDATE SET
        financial_model_data = $2,
        updated_at = NOW()
    `, [projectId, JSON.stringify(newData)]);

    res.json({
      success: true,
      message: 'Financial model updated successfully',
      projectId: projectId
    });

  } catch (error) {
    console.error('Error updating financial model:', error);
    res.status(500).json({ error: 'Failed to update financial model', details: error.message });
  }
});

/**
 * GET /ai/status
 * Check AI service status
 */
router.get('/status', authenticateToken, async (req, res) => {
  const { GROQ_API_KEY } = require('../config/ai');
  
  res.json({
    configured: !!GROQ_API_KEY,
    supportedFormats: SUPPORTED_FORMATS,
    maxFileSize: MAX_FILE_SIZE,
    maxFileSizeMB: MAX_FILE_SIZE / (1024 * 1024)
  });
});

/**
 * Helper function to deep merge objects
 */
function deepMerge(target, source) {
  const result = { ...target };
  
  for (const key of Object.keys(source)) {
    if (source[key] instanceof Object && key in target && target[key] instanceof Object) {
      result[key] = deepMerge(target[key], source[key]);
    } else if (source[key] !== null && source[key] !== undefined) {
      result[key] = source[key];
    }
  }
  
  return result;
}

module.exports = router;
