/**
 * Document Parser Service
 * Handles parsing of PDF, Excel, Word, PowerPoint files
 */

const fs = require('fs');
const path = require('path');

/**
 * Parse PDF file and extract text
 */
async function parsePDF(filePath) {
  try {
    const pdfParse = require('pdf-parse');
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    
    return {
      success: true,
      text: data.text,
      pages: data.numpages,
      info: data.info
    };
  } catch (error) {
    console.error('PDF parsing error:', error);
    return {
      success: false,
      error: error.message,
      text: ''
    };
  }
}

/**
 * Parse Excel file and extract data as text
 */
async function parseExcel(filePath) {
  try {
    const XLSX = require('xlsx');
    const workbook = XLSX.readFile(filePath);
    
    let fullText = '';
    const sheets = [];
    
    workbook.SheetNames.forEach(sheetName => {
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      
      // Convert to text representation
      let sheetText = `\n=== Sheet: ${sheetName} ===\n`;
      jsonData.forEach((row, rowIndex) => {
        if (row.length > 0) {
          sheetText += row.map(cell => cell !== undefined ? String(cell) : '').join(' | ') + '\n';
        }
      });
      
      fullText += sheetText;
      sheets.push({
        name: sheetName,
        data: jsonData
      });
    });
    
    return {
      success: true,
      text: fullText,
      sheets: sheets,
      sheetNames: workbook.SheetNames
    };
  } catch (error) {
    console.error('Excel parsing error:', error);
    return {
      success: false,
      error: error.message,
      text: ''
    };
  }
}

/**
 * Parse Word document (.docx) and extract text
 */
async function parseWord(filePath) {
  try {
    const mammoth = require('mammoth');
    const result = await mammoth.extractRawText({ path: filePath });
    
    return {
      success: true,
      text: result.value,
      messages: result.messages
    };
  } catch (error) {
    console.error('Word parsing error:', error);
    return {
      success: false,
      error: error.message,
      text: ''
    };
  }
}

/**
 * Parse PowerPoint (.pptx) and extract text
 */
async function parsePowerPoint(filePath) {
  try {
    // PowerPoint files are ZIP archives containing XML
    const AdmZip = require('adm-zip');
    const xml2js = require('xml2js');
    
    const zip = new AdmZip(filePath);
    const zipEntries = zip.getEntries();
    
    let fullText = '';
    const slides = [];
    
    // Find slide XML files
    const slideEntries = zipEntries.filter(entry => 
      entry.entryName.match(/ppt\/slides\/slide\d+\.xml/)
    ).sort((a, b) => {
      const numA = parseInt(a.entryName.match(/slide(\d+)/)[1]);
      const numB = parseInt(b.entryName.match(/slide(\d+)/)[1]);
      return numA - numB;
    });
    
    for (const entry of slideEntries) {
      const content = zip.readAsText(entry);
      const parser = new xml2js.Parser();
      const result = await parser.parseStringPromise(content);
      
      // Extract text from slide
      let slideText = extractTextFromPptxXml(result);
      const slideNum = entry.entryName.match(/slide(\d+)/)[1];
      
      fullText += `\n=== Slide ${slideNum} ===\n${slideText}\n`;
      slides.push({
        number: parseInt(slideNum),
        text: slideText
      });
    }
    
    return {
      success: true,
      text: fullText,
      slides: slides,
      slideCount: slides.length
    };
  } catch (error) {
    console.error('PowerPoint parsing error:', error);
    return {
      success: false,
      error: error.message,
      text: ''
    };
  }
}

/**
 * Helper to extract text from PowerPoint XML structure
 */
function extractTextFromPptxXml(xmlObj, texts = []) {
  if (typeof xmlObj === 'string') {
    return xmlObj;
  }
  
  if (Array.isArray(xmlObj)) {
    xmlObj.forEach(item => extractTextFromPptxXml(item, texts));
  } else if (typeof xmlObj === 'object' && xmlObj !== null) {
    // Look for text elements
    if (xmlObj['a:t']) {
      xmlObj['a:t'].forEach(t => {
        if (typeof t === 'string') {
          texts.push(t);
        } else if (t._) {
          texts.push(t._);
        }
      });
    }
    
    // Recurse into child elements
    Object.values(xmlObj).forEach(value => {
      extractTextFromPptxXml(value, texts);
    });
  }
  
  return texts.join(' ');
}

/**
 * Parse CSV file
 */
async function parseCSV(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    
    let text = '';
    lines.forEach((line, index) => {
      text += line.replace(/,/g, ' | ') + '\n';
    });
    
    return {
      success: true,
      text: text,
      lineCount: lines.length
    };
  } catch (error) {
    console.error('CSV parsing error:', error);
    return {
      success: false,
      error: error.message,
      text: ''
    };
  }
}

/**
 * Main parser function - detects file type and parses accordingly
 */
async function parseDocument(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  
  console.log(`Parsing document: ${filePath} (type: ${ext})`);
  
  let result;
  let documentType;
  
  switch (ext) {
    case '.pdf':
      documentType = 'PDF';
      result = await parsePDF(filePath);
      break;
    case '.xlsx':
    case '.xls':
      documentType = 'Excel Spreadsheet';
      result = await parseExcel(filePath);
      break;
    case '.docx':
      documentType = 'Word Document';
      result = await parseWord(filePath);
      break;
    case '.pptx':
      documentType = 'PowerPoint Presentation';
      result = await parsePowerPoint(filePath);
      break;
    case '.csv':
      documentType = 'CSV File';
      result = await parseCSV(filePath);
      break;
    default:
      return {
        success: false,
        error: `Unsupported file format: ${ext}`,
        text: '',
        documentType: 'Unknown'
      };
  }
  
  return {
    ...result,
    documentType,
    fileName: path.basename(filePath),
    fileSize: fs.statSync(filePath).size
  };
}

module.exports = {
  parseDocument,
  parsePDF,
  parseExcel,
  parseWord,
  parsePowerPoint,
  parseCSV
};
