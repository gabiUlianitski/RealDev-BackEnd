/**
 * AI Service - Document parsing and project data extraction
 * Uses Groq API for LLM capabilities
 */

const fetch = require('node-fetch');
const { GROQ_API_KEY, GROQ_API_URL, GROQ_MODEL, TEMPERATURE, MAX_TOKENS } = require('../config/ai');

/**
 * Send a prompt to the Groq LLM and get a response
 */
async function callLLM(systemPrompt, userPrompt) {
  if (!GROQ_API_KEY) {
    throw new Error('GROQ_API_KEY is not configured. Please set it in environment variables.');
  }

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: TEMPERATURE,
        max_tokens: MAX_TOKENS
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Groq API error: ${response.status} - ${errorData.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    let content = data.choices[0].message.content;
    
    // Clean up JSON response
    content = content.trim();
    if (content.startsWith('```json')) content = content.slice(7);
    if (content.startsWith('```')) content = content.slice(3);
    if (content.endsWith('```')) content = content.slice(0, -3);
    content = content.trim();
    
    return content;
  } catch (error) {
    console.error('LLM call failed:', error);
    throw error;
  }
}

/**
 * Extract project data from document text using AI
 */
async function extractProjectData(documentText, documentType = 'unknown') {
  const systemPrompt = `You are an expert financial analyst AI that extracts structured data from real estate project documents.
You must return ONLY valid JSON, no explanations, no markdown formatting outside the JSON.
Be thorough and extract as much data as possible from the document.`;

  const userPrompt = `Analyze this ${documentType} document and extract all project-related financial data.

DOCUMENT CONTENT:
${documentText}

Extract and return a JSON object with this structure (use null for fields not found in the document):

{
  "project": {
    "name": "Project name",
    "description": "Brief description",
    "address": "Full address",
    "city": "City name",
    "country": "Country (default: Germany)",
    "project_type": "residential|commercial|mixed_use|industrial",
    "status": "planning|in_progress|completed",
    "total_units": number or null,
    "total_area_sqm": number or null,
    "land_area_sqm": number or null,
    "floors": number or null,
    "planned_start_date": "YYYY-MM-DD or null",
    "planned_end_date": "YYYY-MM-DD or null"
  },
  "financials": {
    "total_project_cost_eur": number or null,
    "land_acquisition_cost_eur": number or null,
    "construction_cost_eur": number or null,
    "soft_costs_eur": number or null,
    "contingency_eur": number or null,
    "financing_costs_eur": number or null,
    "expected_revenue_eur": number or null,
    "expected_profit_eur": number or null,
    "expected_roi_percent": number or null,
    "price_per_sqm_eur": number or null
  },
  "cost_breakdown": [
    {
      "category": "Category name",
      "description": "Description",
      "amount_eur": number,
      "percentage": number or null
    }
  ],
  "revenue_breakdown": [
    {
      "unit_type": "Type (apartment, office, retail, parking)",
      "count": number,
      "price_per_unit_eur": number or null,
      "total_eur": number or null,
      "area_sqm": number or null
    }
  ],
  "timeline": [
    {
      "phase": "Phase name",
      "start_date": "YYYY-MM-DD or null",
      "end_date": "YYYY-MM-DD or null",
      "duration_months": number or null
    }
  ],
  "funding_sources": [
    {
      "source": "Source name (equity, bank loan, mezzanine, etc)",
      "amount_eur": number,
      "percentage": number or null,
      "interest_rate_percent": number or null
    }
  ],
  "key_metrics": {
    "ltv_percent": number or null,
    "dscr": number or null,
    "irr_percent": number or null,
    "equity_multiple": number or null,
    "break_even_occupancy_percent": number or null
  },
  "extracted_tables": [
    {
      "table_name": "Name/title of the table",
      "headers": ["column1", "column2"],
      "rows": [["value1", "value2"]]
    }
  ],
  "confidence_score": number between 0 and 1,
  "extraction_notes": "Any notes about the extraction, missing data, or uncertainties"
}

Important:
- Convert all monetary values to EUR (note if conversion was needed)
- Parse dates to YYYY-MM-DD format
- Extract ALL tables found in the document
- If a value seems like a percentage, include as decimal (e.g., 15% = 15)
- Include units in descriptions where relevant (sqm, EUR, etc.)

Return ONLY the JSON object.`;

  try {
    const response = await callLLM(systemPrompt, userPrompt);
    const parsedData = JSON.parse(response);
    return {
      success: true,
      data: parsedData
    };
  } catch (error) {
    console.error('Error extracting project data:', error);
    return {
      success: false,
      error: error.message,
      data: null
    };
  }
}

/**
 * Generate a summary of extracted data
 */
async function generateProjectSummary(extractedData) {
  const systemPrompt = `You are a helpful assistant that creates concise project summaries.`;
  
  const userPrompt = `Based on this extracted project data, generate a brief executive summary (2-3 paragraphs) highlighting:
1. Project overview (name, location, type, size)
2. Key financial metrics (total cost, expected revenue, ROI)
3. Notable aspects or risks

Data:
${JSON.stringify(extractedData, null, 2)}

Return the summary as plain text.`;

  try {
    const summary = await callLLM(systemPrompt, userPrompt);
    return summary;
  } catch (error) {
    console.error('Error generating summary:', error);
    return 'Unable to generate summary.';
  }
}

/**
 * Validate and clean extracted data
 */
function validateExtractedData(data) {
  const errors = [];
  const warnings = [];
  
  // Check required fields
  if (!data.project?.name) {
    warnings.push('Project name not found');
  }
  
  // Validate financial totals
  if (data.financials) {
    const { total_project_cost_eur, land_acquisition_cost_eur, construction_cost_eur, soft_costs_eur } = data.financials;
    
    if (total_project_cost_eur && land_acquisition_cost_eur && construction_cost_eur) {
      const calculatedTotal = (land_acquisition_cost_eur || 0) + (construction_cost_eur || 0) + (soft_costs_eur || 0);
      const difference = Math.abs(total_project_cost_eur - calculatedTotal);
      const percentDiff = (difference / total_project_cost_eur) * 100;
      
      if (percentDiff > 20) {
        warnings.push(`Cost breakdown differs from total by ${percentDiff.toFixed(1)}%`);
      }
    }
  }
  
  // Validate percentages
  if (data.funding_sources?.length > 0) {
    const totalPercent = data.funding_sources.reduce((sum, s) => sum + (s.percentage || 0), 0);
    if (totalPercent > 0 && Math.abs(totalPercent - 100) > 5) {
      warnings.push(`Funding sources total ${totalPercent}% (expected ~100%)`);
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings
  };
}

module.exports = {
  callLLM,
  extractProjectData,
  generateProjectSummary,
  validateExtractedData
};
