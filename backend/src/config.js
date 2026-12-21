import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 8000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/designverse',
  floorplanServiceUrl: process.env.FLOORPLAN_SERVICE_URL || 'http://localhost:8001',
  suggestionsServiceUrl: process.env.SUGGESTIONS_SERVICE_URL || 'http://localhost:8002',
  nodeEnv: process.env.NODE_ENV || 'development',
};
