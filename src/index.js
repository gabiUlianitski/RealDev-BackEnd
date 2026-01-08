require('dotenv').config();
const express = require('express');
const cors = require('cors');
const config = require('../config');

const app = express();

// Middleware
app.use(cors({
  origin: config.server.frontendUrl,
  credentials: true
}));
app.use(express.json());

// Routes
const authRoutes = require('./routes/auth');
const statsRoutes = require('./routes/stats');
const adminRoutes = require('./routes/admin');
const projectsRoutes = require('./routes/projects');
const investorPositionsRoutes = require('./routes/investor-positions');
const brokerMandatesRoutes = require('./routes/broker-mandates');
const projectCapitalStackRoutes = require('./routes/project-capital-stack');
const projectFinancialModelRoutes = require('./routes/project-financial-model');
const projectUnitsRoutes = require('./routes/project-units');
const marketplaceRoutes = require('./routes/marketplace');
const gridImportRoutes = require('./routes/grid-import');
const aiRoutes = require('./routes/ai');

app.use('/api/auth', authRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/projects', projectsRoutes);
app.use('/api/investor-positions', investorPositionsRoutes);
app.use('/api/broker-mandates', brokerMandatesRoutes);
app.use('/api/project-capital-stack', projectCapitalStackRoutes);
app.use('/api/project-financial-model', projectFinancialModelRoutes);
app.use('/api/project-units', projectUnitsRoutes);
app.use('/api/marketplace', marketplaceRoutes);
app.use('/api/grid-import', gridImportRoutes);
app.use('/api/ai', aiRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    database: config.db.database,
    port: config.server.port
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
const PORT = config.server.port;
app.listen(PORT, () => {
  console.log(`🚀 RealDev Backend running on http://localhost:${PORT}`);
  console.log(`📊 Database: ${config.db.database}@${config.db.host}:${config.db.port}`);
  console.log(`🌐 Frontend URL: ${config.server.frontendUrl}`);
});
