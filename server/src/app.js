const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const mongoSanitize = require('express-mongo-sanitize');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
require('./models');
const routes = require('./routes');
const openapi = require('./docs/openapi');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');

// API docs. Mounted before helmet's strict CSP, which would block Swagger UI's assets.
app.get('/api/docs.json', (_req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'FoodShare API docs' }));

app.use(helmet());
app.use(
  cors({
    origin: env.clientOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  }),
);
app.use(express.json({ limit: '3mb' })); // room for one small base64 image per listing
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use(mongoSanitize()); // strips keys beginning with $ or containing .
if (!env.isTest) app.use(morgan(env.isProd ? 'combined' : 'dev'));

const serviceInfo = (_req, res) =>
  res.json({
    success: true,
    data: {
      name: 'Food Waste Redistribution Platform API',
      status: 'running',
      health: '/api/health',
      docs: '/api/docs',
    },
    message: 'API is running. Open /api/docs for the endpoint reference. The web app runs on the client dev server.',
  });
app.get('/', serviceInfo);
app.get('/api', serviceInfo);

app.use('/api', apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
